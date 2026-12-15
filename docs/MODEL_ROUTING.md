# Governed model selection

The three existing authenticated humanitarian AI workflows accept `provider: "auto"`
with no `model`. Explicit provider/model requests retain their existing behavior.
The router selects one model; it does not make parallel calls, retry failed requests,
or send a request to another provider as a fallback.

## Selection algorithm

The operator supplies `Z1_MODEL_ROUTING_PROFILES` as a JSON array. Every entry needs:

- `provider`, `model`: an existing provider and an independently allowlisted model.
- `action`: the exact trusted action assigned by the server route.
- `quality`: a comparable evaluation score from 0 to 1, higher is better.
- `costPerRequest`: measured or estimated cost using the same currency/workload across candidates.
- `latencyMs`: measured latency using the same workload across candidates.
- `evaluationId`: a non-sensitive identifier for the operator's evaluation record.
- `validUntil`: an ISO 8601 expiry timestamp; expired profiles are ineligible.
- `allowConfidential`: explicit operator approval for this provider/model to receive
  potentially confidential workflow parameters. Only `true` is eligible.

First filter by action, expiry, confidentiality approval, configured credential and
model allowlist. Rank by quality descending, cost ascending, latency ascending,
then provider and model identifier for deterministic ties. This is a transparent
lexicographic algorithm, not a claim of measured superiority over other platforms.
Quality/cost/latency are operator-supplied evidence; the router does not verify the
underlying benchmark. Use a consistent task-specific evaluation set. Do not invent
performance values to activate routing. No routing profiles are enabled by default.
Malformed or duplicate configuration fails closed, as does an empty eligible set.

## Isolated AI container

Build with `docker build -f Dockerfile.z1-ai -t z1-ai .`. This image serves
only `/health` and the existing `/api/z1/ai/*` routes, not the full Z1 API.
It listens on port 8080 by default; `Z1_API_PORT` and `Z1_API_HOST` override
the port and interface. Put it behind a private, TLS-terminating gateway;
the health endpoint is unauthenticated and AI routes require the configured
gateway token in the HTTP Authorization header.

Supply configuration at runtime using the deployment secret manager, not build
arguments or committed files:

- `Z1_MODEL_GATEWAY_TOKEN`: at least 32 non-whitespace characters, generated
  with a cryptographically secure random generator.
- At least one provider credential and its explicit model allowlist, e.g.
  `OPENAI_API_KEY` and `Z1_OPENAI_MODELS`. Each configured model is validated.
- `Z1_MODEL_AUDIT_PATH`: an absolute path on a private persistent volume
  writable by the image's non-root `node` user (UID 1000).
- `Z1_MODEL_ROUTING_PROFILES`: optional JSON array described above. Without
  eligible profiles, `provider: "auto"` fails closed; explicit models still work.

For example, after securely provisioning an environment file outside the source
tree and a private writable audit directory:

```sh
docker run --rm -p 127.0.0.1:8080:8080 \
  --env-file /secure/path/z1-ai.env \
  --mount type=bind,src=/secure/path/z1-audit,dst=/audit \
  z1-ai
```

Set `Z1_MODEL_AUDIT_PATH=/audit/events.jsonl` in that environment file.
Startup fails if required configuration is missing or malformed, or the audit
file cannot be opened. Requests also fail closed if an audit write fails. Back
up, monitor and rotate the private audit volume according to retention policy;
container-local storage is not durable. Do not mount credentials into the build
context. CI tests the HTTP contract, routing, mocked provider requests and
file-backed audit, and builds and smoke-tests the image without real secrets.

The current AI gateway does **not** implement PostgreSQL/pgvector memory or
database persistence. Its audit integration is JSONL, so database integration
tests and a database deployment are not yet available; they require the
separate memory/database implementation.

## ModelScope

ModelScope is available as provider `modelscope` through its OpenAI-compatible
inference endpoint. Configure the server secret `MODELSCOPE_TOKEN` and the
explicit comma-separated model allowlist `Z1_MODELSCOPE_MODELS`, using namespaced
IDs such as `Qwen/Qwen3.5-35B-A3B`. ModelScope IDs are validated as
`namespace/model`; requests go only to the fixed official inference endpoint.

For image understanding, configure `Z1_MODELSCOPE_VISION_MODELS` with model IDs
that are also in `Z1_MODELSCOPE_MODELS`. For the documented Qwen3.5 image-input
model, the operator-side configuration is:

```text
MODELSCOPE_TOKEN=<store as a server secret>
Z1_MODELSCOPE_MODELS=Qwen/Qwen3.5-35B-A3B
Z1_MODELSCOPE_VISION_MODELS=Qwen/Qwen3.5-35B-A3B
```
 The authenticated endpoint
`POST /api/z1/ai/vision-question` accepts one question and one inline PNG, JPEG,
or WebP data URL (decoded image limit: 4 MiB). It does not fetch remote URLs.
The model receives the fixed Z1 policy and a user image as untrusted input; audit
records a content hash, not the image or question. A supported model card must
confirm image input before the operator adds its ID to the vision allowlist.

For text-to-image generation, configure the server secret MODELSCOPE_TOKEN and
a separate image model allowlist, Z1_MODELSCOPE_IMAGE_MODELS. The authenticated
POST /api/z1/ai/hologram accepts an allowlisted image model and a bounded visual
description, then submits a server-owned prompt for a friendly fictional AI being
in a luminous hologram style. ModelScope runs this as an asynchronous image task;
the response contains a protected taskUrl to poll. Completed tasks return the
ModelScope image URL. Z1 never fetches that URL. The task endpoint remains protected
by Z1_MODEL_GATEWAY_TOKEN and image-generation requests are audited by content hash.

A collection is a catalog grouping, not a single runnable model. Z1 does not
bulk-download every collection entry or execute repository code. Image editing,
speech, embeddings, datasets, and local-weight entries still require their own
task adapters. No ModelScope account or API token is enabled by default.

Client-provided profiles, quality scores and confidentiality labels cannot change
the server configuration. The route controls the action and prompt template.
A supplied model with `provider: "auto"` is rejected. The router returns the selected
model and evaluation identifier so the choice can be traced.

## Privacy boundary

Selection is audited before model dispatch. The audit records identifiers and the
selection reason, not region/prompt contents or API credentials. The existing model
policy audit and authorization checks still run. An audit write failure prevents
outbound calls. HTTP redirects are refused so credentials and request bodies are
not automatically forwarded to a redirect destination.

Provider credentials belong on the server. Vite no longer substitutes a Gemini
API key into browser JavaScript. Never use a `VITE_` prefix for secrets. The ignored
`.env.local` is not a deployment secret manager and is not automatically loaded by
`node runtime/z1-api.mjs`; production must inject secrets through its deployment
configuration. Local Node 22+ can explicitly load the ignored environment file.
Do not package or upload this file with source or browser assets.

The confidentiality flag is an operator approval, not proof of a provider's retention,
training or legal guarantees. Those require account-level provider configuration and
review. This change protects the AI workflow boundary only; it is not a full security
audit of the rest of Z1 or of third-party AI systems. No private production data was
used for testing. No live model request was made as part of these tests.

## Validation

Run `node --test tests/model-router.test.mjs tests/model_policy_gateway.test.mjs tests/z1-ai-api.test.mjs tests/humanitarian_policy.test.mjs`.
Tests cover stable ranking, missing/expired approvals, invalid configuration,
authenticated routing, redacted audit, audit failure, no automatic fallback,
and ModelScope namespaced model allowlisting and response normalization.
