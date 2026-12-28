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
    .followSslRedirects(false).callTimeout(8, TimeUnit.SECONDS).build()

private suspend fun assistantRequest(base: String, token: String, route: String, body: JSONObject?): JSONObject =
    withContext(Dispatchers.IO) {
        val root = base.trim().toHttpUrlOrNull() ?: error("Ungültige API-Adresse.")
        require(root.username.isEmpty() && root.password.isEmpty() && root.query == null && root.fragment == null)
        require(root.scheme == "https" || (root.scheme == "http" && root.host in setOf("127.0.0.1", "localhost", "10.0.2.2"))) {
            "HTTPS ist für entfernte Server erforderlich."
        }
        require(token.length >= 32) { "Assistenten-Schlüssel fehlt." }
        val url = root.newBuilder().encodedPath("/api/z1/assistant/" + route).build()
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
    val commands = mapOf("status" to "Status", "modules" to "Module", "council" to "Rat der 33", "help" to "Hilfe")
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
