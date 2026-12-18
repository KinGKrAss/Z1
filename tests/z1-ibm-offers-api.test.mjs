import test from "node:test";
import assert from "node:assert/strict";
import {
  handleIbmOffersApi,
  IBM_OFFERS_URL,
  Z1_MODULES_RESPONSE
} from "../runtime/z1-ibm-offers-api.mjs";

function runRoute(route, method = "GET") {
  const response = { headers: {} };
  response.writeHead = (status, headers) => {
    response.status = status;
    response.headers = headers;
  };
  response.end = () => { response.ended = true; };
  const handled = handleIbmOffersApi(
    { method },
    response,
    new URL(`http://localhost${route}`),
    { json: (_res, status, body) => { response.status = status; response.body = body; } }
  );
  return {
    handled,
    status: response.status,
    headers: response.headers,
    body: response.body,
    ...(response.ended === undefined ? {} : { ended: response.ended })
  };
}

test("IBM offers API returns the configured destination", () => {
  assert.deepEqual(runRoute("/api/z1/ibm-offers"), {
    handled: true,
    headers: {},
    status: 200,
    body: { provider: "IBM", url: IBM_OFFERS_URL }
  });
});

test("IBM offers redirect sends clients to the configured destination", () => {
  const response = runRoute("/api/z1/ibm-offers/redirect");
  assert.equal(response.handled, true);
  assert.equal(response.status, 302);
  assert.equal(response.headers.location, IBM_OFFERS_URL);
  assert.equal(response.ended, true);
});

test("IBM offers endpoints reject unsupported methods", () => {
  assert.deepEqual(runRoute("/api/z1/ibm-offers", "POST").body, {
    error: "method_not_allowed"
  });
  assert.equal(runRoute("/api/z1/ibm-offers", "POST").status, 405);
});

test("module catalog exposes the IBM offers URL and both endpoints", () => {
  assert.deepEqual(Z1_MODULES_RESPONSE.links.ibmOffers, {
    url: IBM_OFFERS_URL,
    api: "/api/z1/ibm-offers",
    redirect: "/api/z1/ibm-offers/redirect"
  });
});
