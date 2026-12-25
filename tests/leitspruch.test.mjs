import test from "node:test";
import assert from "node:assert/strict";
import { NYX_LEITSPRUCH } from "../modules/loewenherz/loewenherz.mjs";
test("Leitspruch steht in Z1", () => {
  assert.match(NYX_LEITSPRUCH, /Nyx wacht/);
  assert.match(NYX_LEITSPRUCH, /Kein Code geht raus/);
  assert.match(NYX_LEITSPRUCH, /Herz ist Trumpf/);
});
