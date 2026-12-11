/** Vietnamese phone input → "0xxxxxxxxx" (spaces / dots / +84 / 84 / 0084 / "+84 0…"). */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatVnPhone, toVnLocalPhone } from "../src/lib/phone.ts";

describe("toVnLocalPhone", () => {
  it("accepts every common way of typing a VN mobile", () => {
    for (const v of ["0908736251", "0908 736 251", "0908.736.251", "0908-736-251", "(0908) 736 251", "+84 908736251", "+84908736251", "84908736251", "+84 0908736251", "840908736251", "0084908736251", "00 84 908 736 251", " 908736251 "]) {
      assert.equal(toVnLocalPhone(v), "0908736251", v);
    }
  });
  it("keeps real 08x numbers (Vinaphone 084…) intact", () => {
    assert.equal(toVnLocalPhone("0849123456"), "0849123456");
    assert.equal(toVnLocalPhone("+84 849123456"), "0849123456");
  });
  it("rejects non-mobile / wrong length / empty", () => {
    for (const v of ["", "   ", "090873625", "09087362511", "0208736251", "abc", "+1 415 555 0100"]) assert.equal(toVnLocalPhone(v), null, v);
  });
  it("formats for display", () => {
    assert.equal(formatVnPhone("+84908736251"), "0908 736 251");
    assert.equal(formatVnPhone("hello"), "hello");
  });
});
