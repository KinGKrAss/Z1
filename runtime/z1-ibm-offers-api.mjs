export const IBM_OFFERS_URL = "https://www.ibm.com/de-de/products/offers-and-discounts?lnk=hpls1de";

export const Z1_MODULES_RESPONSE = {
  modules: [
    "zoe",
    "gaia",
    "fortuna",
    "electra",
    "diplomatie",
    "ppt",
    "diplomatic-family-gateway",
    "gitta-asset-validation",
    "humanitarian-peace-policy",
    "z1-speak",
    "gobtcpay-pos"
  ],
  links: {
    ibmOffers: {
      url: IBM_OFFERS_URL,
      api: "/api/z1/ibm-offers",
      redirect: "/api/z1/ibm-offers/redirect"
    }
  }
};

export function handleIbmOffersApi(req, res, url, { json }) {
  if (url.pathname !== "/api/z1/ibm-offers" && url.pathname !== "/api/z1/ibm-offers/redirect") {
    return false;
  }
  if (req.method !== "GET") {
    json(res, 405, { error: "method_not_allowed" });
    return true;
  }
  if (url.pathname === "/api/z1/ibm-offers/redirect") {
    res.writeHead(302, { location: IBM_OFFERS_URL });
    res.end();
    return true;
  }
  json(res, 200, { provider: "IBM", url: IBM_OFFERS_URL });
  return true;
}
