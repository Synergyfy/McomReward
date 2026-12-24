import {
  getParticipantLookupCandidates,
  normalizeUkPhoneNumber,
} from "./phone.util";

describe("phone.util", () => {
  describe("normalizeUkPhoneNumber", () => {
    it("normalizes common UK formats to E.164", () => {
      expect(normalizeUkPhoneNumber("07700 900123")).toBe("+447700900123");
      expect(normalizeUkPhoneNumber("7700900123")).toBe("+447700900123");
      expect(normalizeUkPhoneNumber("+44 7700 900123")).toBe("+447700900123");
      expect(normalizeUkPhoneNumber("447700900123")).toBe("+447700900123");
      expect(normalizeUkPhoneNumber("020 7946 0958")).toBe("+442079460958");
    });

    it("rejects empty and non-UK numbers", () => {
      expect(normalizeUkPhoneNumber("")).toBeNull();
      expect(normalizeUkPhoneNumber("123")).toBeNull();
      expect(normalizeUkPhoneNumber("ALICE0001")).toBeNull();
    });
  });

  describe("getParticipantLookupCandidates", () => {
    it("includes local and international variants for a UK number", () => {
      const candidates = getParticipantLookupCandidates("07700 900123");
      expect(candidates).toContain("07700 900123");
      expect(candidates).toContain("07700900123");
      expect(candidates).toContain("+447700900123");
      expect(candidates).toContain("447700900123");
      expect(candidates).toContain("7700900123");
    });

    it("keeps a 9-character unique code lookup untouched", () => {
      expect(getParticipantLookupCandidates("ALICE0001")).toEqual([
        "ALICE0001",
      ]);
    });
  });
});
