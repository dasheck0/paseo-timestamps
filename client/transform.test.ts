import { describe, expect, it } from "vitest";
import { transformMessage } from "./transform";
import { messageReplacementSchema } from "./message-schema";

describe("public timeline transformers", () => {
  it.each(["user", "assistant"] as const)("leaves Paseo system envelopes to the native renderer for %s", (role) => {
    for (const phase of ["streaming", "complete"] as const) {
      for (const text of [
        '<paseo-system version="1" kind="agent-notification" event="finished">',
        '\n <paseo-system version="1" kind="agent-notification" event="finished">&lt;agent-response&gt;Done&lt;/agent-response&gt;</paseo-system>\n<system-reminder>Internal context</system-reminder>',
        "<paseo-system>Internal context</paseo-system>",
      ]) {
        expect(transformMessage(role)({ item: { type: `${role}_message`, text }, phase })).toBeUndefined();
      }
    }
  });

  it.each(["user", "assistant"] as const)("preserves ordinary text and markup for %s", (role) => {
    for (const text of [
      "<paseo-system-example>Not a system envelope</paseo-system-example>",
      "<system-reminder-example>Ordinary markup</system-reminder-example>",
      "<section>Ordinary markup</section>",
    ]) {
      expect(transformMessage(role)({ item: { type: `${role}_message`, text }, phase: "complete" })?.items[0].data.text).toBe(text);
    }
  });

  it.each(["user", "assistant"] as const)("hides internal blocks only in replacement data for %s in both phases", (role) => {
    for (const phase of ["streaming", "complete"] as const) {
      for (const [text, visible] of [
        ["Before<system-reminder>secret</system-reminder> after", "Before after"],
        ['Before<paseo-system version="1">secret</paseo-system> after', "Before after"],
        ['A<system-reminder>one\ntwo</system-reminder>B<paseo-system kind="test">three\nfour</paseo-system>C', "ABC"],
        ["Before<system-reminder>unfinished\nsecret", "Before"],
        ['Before<paseo-system kind="test">unfinished', "Before"],
        ['Before<paseo-system kind="unfinished', "Before"],
        ["A<system-reminder>hidden</system-reminder>B<system-reminder>unfinished", "AB"],
        ['```xml\n<paseo-system version="1">Example</paseo-system>\n```', "```xml\n\n```"],
        ["> <system-reminder>Example</system-reminder>", "> "],
      ]) {
        const item = Object.freeze({ type: `${role}_message` as const, text });
        expect(transformMessage(role)({ item, phase })?.items[0].data).toEqual({ role, text: visible, phase });
        expect(item.text).toBe(text);
      }
    }
  });

  it.each(["user", "assistant"] as const)("keeps empty cleaned %s messages native", (role) => {
    for (const phase of ["streaming", "complete"] as const) {
      for (const text of [
        "<system-reminder>secret</system-reminder>",
        " \n<system-reminder>unfinished",
        ' <system-reminder>secret</system-reminder>\n<paseo-system kind="test">secret</paseo-system> ',
      ]) {
        expect(transformMessage(role)({ item: { type: `${role}_message`, text }, phase })).toBeUndefined();
      }
    }
  });

  it("preserves exact text and uses no fabricated item identity", () => {
    const text = "  Keep **all** text.\n\n[link](https://example.test)  ";
    const input = { item: { type: "user_message", text, messageId: "u-1" }, phase: "complete" } as const;
    const first = transformMessage("user")(input);
    expect(transformMessage("user")(input)).toEqual(first);
    expect(first?.items[0]).toMatchObject({ kind: "paseo-timestamps-message", data: { role: "user", text, phase: "complete" } });
    expect(first?.items[0]).not.toHaveProperty("id");
  });

  it.each(["user", "assistant"] as const)("preserves complete %s source in both phases without metadata", (role) => {
    const text = "  # Heading\n\n```ts\nconst x = 1;\n```\n[link](https://example.test)\n  ";
    for (const phase of ["streaming", "complete"] as const) {
      expect(transformMessage(role)({ item: { type: `${role}_message`, text }, phase })?.items[0].data)
        .toEqual({ role, text, phase });
    }
  });

  it.each([
    { text: " \n\t " },
    { text: "data:image/png;base64,aGVsbG8=" },
    { text: "file", images: [] },
    { text: "file", content: [] },
    { text: "file", attachments: [] },
  ])("preserves native handling of exposed rich or empty payloads: %j", (payload) => {
    expect(transformMessage("user")({ item: { type: "user_message", ...payload } as never, phase: "complete" })).toBeUndefined();
  });

  it.each([null, {}, { role: "tool", text: "x", phase: "complete" }, { role: "user", text: 1, phase: "complete" }, { role: "assistant", text: "x", phase: "unknown" }])("rejects invalid renderer data %j", (data) => {
    expect(messageReplacementSchema.safeParse(data).success).toBe(false);
  });

  it("carries actual assistant message text and phase transitions", () => {
    const item = { type: "assistant_message", text: "unfinished **markdown", messageId: "a-1" } as const;
    const transform = transformMessage("assistant");
    expect(transform({ item, phase: "streaming" })?.items[0]?.data).toEqual({ role: "assistant", text: item.text, phase: "streaming" });
    expect(transform({ item, phase: "complete" })?.items[0]?.data).toEqual({ role: "assistant", text: item.text, phase: "complete" });
  });

  it("leaves malformed, empty and attachment-bearing items to native host", () => {
    const transform = transformMessage("user");
    expect(transform({ item: { type: "user_message", text: "" }, phase: "complete" })).toBeUndefined();
    expect(transform({ item: { type: "user_message", text: "file", attachments: [{}] } as never, phase: "complete" })).toBeUndefined();
    expect(transform({ item: { type: "user_message", text: 42 } as never, phase: "complete" })).toBeUndefined();
  });
});
