package com.kingkrass.z1

import android.app.Activity
import android.content.Intent
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.Locale
import java.util.concurrent.TimeUnit

private val assistantHttp = OkHttpClient.Builder().followRedirects(false)
    .followSslRedirects(false).callTimeout(45, TimeUnit.SECONDS).build()

private suspend fun assistantRequest(base: String, token: String, route: String, body: JSONObject?): JSONObject =
    withContext(Dispatchers.IO) {
        val root = base.trim().toHttpUrlOrNull() ?: error("Ungültige API-Adresse.")
        require(root.username.isEmpty() && root.password.isEmpty() && root.query == null && root.fragment == null)
        require(root.scheme == "https" || (root.scheme == "http" && root.host in setOf("127.0.0.1", "localhost", "10.0.2.2"))) {
            "HTTPS ist für entfernte Server erforderlich."
        }
        require(token.length >= 32) { "Assistenten-Schlüssel fehlt." }
        val url = root.newBuilder().encodedPath(when(route) { "ensemble" -> "/api/z1/ai/ensemble"; "memory" -> "/api/z1/avatar/memory-search"; else -> "/api/z1/assistant/" + route }).build()
        val builder = Request.Builder().url(url).header("Authorization", "Bearer " + token)
        if (body != null) builder.post(body.toString().toRequestBody("application/json".toMediaType()))
        assistantHttp.newCall(builder.build()).execute().use {
            if (!it.isSuccessful) error("Z1 API HTTP " + it.code)
            JSONObject(it.body?.string().orEmpty())
        }
    }

@Composable
fun ZoeAssistantDashboard(modifier: Modifier = Modifier) {
    var baseUrl by remember { mutableStateOf("http://127.0.0.1:3001") }
    var token by remember { mutableStateOf("") }
    var text by remember { mutableStateOf("") }
    var phrase by remember { mutableStateOf("") }
    var command by remember { mutableStateOf("status") }
    var reply by remember { mutableStateOf("") }
    var aliases by remember { mutableStateOf<List<Pair<String,String>>>(emptyList()) }
    var busy by remember { mutableStateOf(false) }
    var ttsReady by remember { mutableStateOf(false) }
    val commands = mapOf("status" to "Status", "modules" to "Module", "council" to "Rat der 33", "models" to "Modelle", "help" to "Hilfe")
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val tts = remember { TextToSpeech(context.applicationContext) { status -> ttsReady = status == TextToSpeech.SUCCESS } }
    DisposableEffect(tts) { onDispose { tts.stop(); tts.shutdown() } }
    val voice = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            text = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()?.take(500) ?: ""
        }
    }
    fun request(route: String, body: JSONObject?) {
        busy = true
        reply = ""
        val address = baseUrl
        val key = token
        scope.launch {
            try {
                val response = assistantRequest(address, key, route, body)
                reply = response.optString("reply")
                response.optJSONObject("data")?.optJSONArray("roles")?.let { roles ->
                    reply += "\n" + (0 until roles.length()).joinToString("\n") { i ->
                        roles.getJSONObject(i).let { it.optString("name") + " · " + it.optString("domain") }
                    }
                }
                response.optJSONArray("aliases")?.let { array ->
                    aliases = (0 until array.length()).map { i ->
                        array.getJSONObject(i).let { it.getString("phrase") to it.getString("command") }
                    }
                }
            } catch (e: kotlinx.coroutines.CancellationException) { throw e }
            catch (e: Exception) { reply = "Anfrage fehlgeschlagen: " + (e.message ?: "Verbindungsfehler") }
            finally { busy = false }
        }
    }
    val enabled = !busy && token.length >= 32
    Column(modifier.verticalScroll(rememberScrollState()).padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Zoë · Z1-Assistent", style = MaterialTheme.typography.headlineSmall)
        Text("Befehle sprechen oder schreiben. Die Eingabe wird vor dem Senden angezeigt.")
        OutlinedTextField(baseUrl, {baseUrl=it;aliases=emptyList();reply=""}, enabled=!busy, label={Text("API-Adresse")}, modifier=Modifier.fillMaxWidth(), singleLine=true)
        OutlinedTextField(token, {token=it;aliases=emptyList();reply=""}, enabled=!busy, label={Text("Assistenten-Schlüssel")}, visualTransformation=PasswordVisualTransformation(), modifier=Modifier.fillMaxWidth(), singleLine=true)
        OutlinedTextField(text, {text=it.take(500)}, label={Text("Befehl")}, modifier=Modifier.fillMaxWidth())
        Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
            OutlinedButton(enabled=!busy, onClick={
                try {
                    voice.launch(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                        putExtra(RecognizerIntent.EXTRA_LANGUAGE, "de-DE")
                        putExtra(RecognizerIntent.EXTRA_PROMPT, "Sprich einen Z1-Befehl")
                    })
                } catch (_: Exception) { reply="Spracherkennung nicht verfügbar. Bitte tippen." }
            }) { Text("Sprechen") }
            Button(enabled=enabled&&text.isNotBlank(),onClick={request("command",JSONObject().put("text",text))}) {Text("Senden")}
        }
        commands.forEach { (_, label) ->
            OutlinedButton(enabled=enabled,onClick={request("command",JSONObject().put("text",label))}) {Text(label)}
        }
        if (busy) CircularProgressIndicator()
        if (reply.isNotBlank()) {
            Text(reply)
            OutlinedButton(enabled=ttsReady,onClick={
                if(tts.setLanguage(Locale.GERMAN) < 0) reply="Deutsche Sprachausgabe nicht verfügbar.\n" + reply
                else tts.speak(reply,TextToSpeech.QUEUE_FLUSH,null,"z1-assistant")
            }) {Text("Vorlesen")}
        }
        HorizontalDivider()
        Text("Kurzbefehl lernen",style=MaterialTheme.typography.titleMedium)
        OutlinedTextField(phrase,{phrase=it.take(80)},label={Text("Eigener Kurzbefehl")},modifier=Modifier.fillMaxWidth())
        commands.forEach { (id,label) ->
            Row { RadioButton(selected=command==id,onClick={command=id});Text(label,modifier=Modifier.padding(top=12.dp)) }
        }
        Button(enabled=enabled&&phrase.isNotBlank(),onClick={
            request("aliases",JSONObject().put("action","learn").put("phrase",phrase).put("command",command).put("confirmed",true))
        }) {Text("Kurzbefehl verbindlich speichern")}
        OutlinedButton(enabled=enabled,onClick={request("aliases",null)}) {Text("Kurzbefehle laden")}
        ModelEnsembleControls(baseUrl)
        MemorySearchControls(baseUrl)
        aliases.forEach { (alias,target) ->
            Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                Text(alias + " → " + (commands[target] ?: target),modifier=Modifier.weight(1f))
                OutlinedButton(enabled=enabled,onClick={
                    request("aliases",JSONObject().put("action","remove").put("phrase",alias).put("confirmed",true))
                }) {Text("Entfernen")}
            }
        }
    }
}


@Composable
private fun ModelEnsembleControls(baseUrl: String) {
    var key by remember { mutableStateOf("") }
    var region by remember { mutableStateOf("") }
    var confirmed by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var answer by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    HorizontalDivider()
    Text("KI-Modellvergleich", style=MaterialTheme.typography.titleMedium)
    Text("Friedensvermittlung: unabhängige Entwürfe. Keine verifizierten Fakten.")
    OutlinedTextField(key,{key=it;confirmed=false;answer=""},label={Text("Vergleichsschlüssel")},visualTransformation=PasswordVisualTransformation(),enabled=!busy,modifier=Modifier.fillMaxWidth())
    OutlinedTextField(region,{region=it.take(100);confirmed=false},label={Text("Öffentliche Region")},enabled=!busy,modifier=Modifier.fillMaxWidth())
    Row {
        Checkbox(checked=confirmed,onCheckedChange={confirmed=it},enabled=!busy)
        Text("Öffentliche Region an mehrere Anbieter senden. Es können API-Kosten entstehen.",modifier=Modifier.weight(1f))
    }
    Button(enabled=!busy&&confirmed&&key.length>=32&&region.trim().length>=2,onClick={
        busy=true;confirmed=false;answer=""
        val address=baseUrl
        val access=key
        val body=JSONObject().put("workflow","peace-mediation").put("region",region).put("confirmed",true)
        scope.launch {
            try {
                val result=assistantRequest(address,access,"ensemble",body)
                val entries=result.getJSONArray("results")
                answer=result.getInt("responded").toString()+" von "+result.getInt("requested")+" Anbietern haben geantwortet.\n\n"+
                    (0 until entries.length()).joinToString("\n\n") { i ->
                        entries.getJSONObject(i).let { item ->
                            item.getString("provider")+" · "+item.getString("model")+"\n"+
                            if(item.optString("status")=="responded") item.optString("text") else "Keine bestätigte Antwort."
                        }
                    }
            } catch(e:kotlinx.coroutines.CancellationException){throw e}
            catch(e:Exception){answer="Vergleich fehlgeschlagen. Keine automatische Wiederholung."}
            finally{busy=false}
        }
    }) {Text(if(busy) "Vergleiche …" else "Modelle vergleichen")}
    if(answer.isNotBlank()) Text(answer)
}


@Composable
private fun MemorySearchControls(baseUrl: String) {
    var key by remember { mutableStateOf("") }
    var query by remember { mutableStateOf("") }
    var character by remember { mutableStateOf("zoe") }
    var result by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val scope=rememberCoroutineScope()
    HorizontalDivider()
    Text("Privates Gedächtnis",style=MaterialTheme.typography.titleMedium)
    Text("Nur lesende Suche in freigegebenen Z1-Gedächtniseinträgen. Keine Weitergabe an Online-Modelle.")
    OutlinedTextField(key,{key=it;result=""},label={Text("Memory-Schlüssel")},visualTransformation=PasswordVisualTransformation(),enabled=!busy,modifier=Modifier.fillMaxWidth())
    Row {
        mapOf("zoe" to "Zoë","luna" to "Luna","nyx" to "Nyx").forEach { (id,name) ->
            Column(Modifier.weight(1f)) {
                RadioButton(selected=character==id,onClick={character=id;result=""},enabled=!busy)
                Text(name)
            }
        }
    }
    OutlinedTextField(query,{query=it.take(200)},label={Text("Suchbegriff")},enabled=!busy,modifier=Modifier.fillMaxWidth())
    Button(enabled=!busy&&key.length>=32&&query.trim().length>=2,onClick={
        busy=true;result=""
        val address=baseUrl
        val access=key
        val body=JSONObject().put("characterId",character).put("query",query)
        scope.launch {
            try {
                val response=assistantRequest(address,access,"memory",body)
                val entries=response.getJSONArray("results")
                result=if(entries.length()==0) "Keine passenden Einträge gefunden." else
                    (0 until entries.length()).joinToString("\n\n") { i ->
                        entries.getJSONObject(i).let { item ->
                            item.optString("title")+"\n"+item.optString("excerpt")+"\nQuelle: "+item.optString("sourceReference","nicht angegeben")
                        }
                    }
            }catch(e:kotlinx.coroutines.CancellationException){throw e}
            catch(e:Exception){result="Gedächtnissuche nicht verfügbar."}
            finally{busy=false}
        }
    }) {Text(if(busy) "Suche …" else "Gedächtnis durchsuchen")}
    if(result.isNotBlank()) Text(result)
}
