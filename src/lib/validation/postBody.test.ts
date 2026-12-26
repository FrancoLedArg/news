import { describe, expect, it } from "vitest";

import { findEmbed, postBodySchema } from "./postBody";

describe("findEmbed", () => {
  it.each([
    ["https://www.youtube.com/watch?v=Xb3c8kQ", "YouTube"],
    ["https://youtu.be/Xb3c8kQ?si=abc", "YouTube"],
    ["https://m.youtube.com/shorts/Xb3c8kQ", "YouTube"],
    ["https://www.instagram.com/reel/C1a2b3/", "Instagram"],
    ["https://x.com/municipio/status/731", "X"],
    ["https://twitter.com/municipio/status/731", "X"],
    ["https://www.facebook.com/municipio/posts/731", "Facebook"],
    ["https://es-la.facebook.com/municipio/posts/731", "Facebook"],
    ["https://fb.watch/aBc1/", "Facebook"],
  ])("knows the network of %s", (address, network) => {
    expect(findEmbed(address)).toEqual({ url: address, network });
  });

  it.each([
    "Un video",
    "https://www.tiktok.com/@municipio/video/731",
    "https://youtu.be/Xb3c8kQ https://youtu.be/a",
    "youtube.com.evil.test/watch?v=Xb3c8kQ",
    "ftp://www.youtube.com/watch?v=Xb3c8kQ",
    "https://a-b.facebook.com/posts/731",
    "javascript:alert('https://youtu.be/')",
    "https://youtube.com.evil.test/watch?v=Xb3c8kQ",
    "https://evil-youtube.com/watch?v=Xb3c8kQ",
    "https://evil.test/https://youtu.be/Xb3c8kQ",
    "https://youtube.com@evil.test/watch",
    "https://ana@youtube.com/watch?v=Xb3c8kQ",
    "https://youtube.com:8443/watch?v=Xb3c8kQ",
    "https://l.facebook.com/l.php?u=evil.test",
  ])("knows no network in %j", (address) => {
    expect(findEmbed(address)).toBeNull();
  });
});

describe("the limits of a post's text", () => {
  const takes = (...children: unknown[]) =>
    postBodySchema.safeParse({ root: { type: "root", children } }).success;
  const words = (length: number) => ({
    type: "text",
    text: "a".repeat(length),
  });

  it("takes a photo's caption of up to 300 characters, as the cover's", () => {
    const captioned = (length: number) => ({
      type: "photo",
      caption: "a".repeat(length),
    });

    expect(takes(captioned(300))).toBe(true);
    expect(takes(captioned(301))).toBe(false);
  });

  it("counts only the characters staff see, up to 100,000", () => {
    const paragraph = {
      type: "paragraph",
      children: [
        {
          type: "link",
          url: `https://botica.test/${"u".repeat(5000)}`,
          children: [words(50_000)],
        },
      ],
    };
    const list = (length: number) => ({
      type: "list",
      children: [{ type: "listitem", children: [words(length)] }],
    });

    expect(takes(paragraph, list(50_000))).toBe(true);
    expect(takes(paragraph, list(50_001))).toBe(false);
  });

  it("counts the fields of the cards and the captions too", () => {
    const cards = (length: number) => [
      {
        type: "quote-card",
        text: "a".repeat(25_000),
        author: "a".repeat(25_000),
      },
      { type: "question", text: "a".repeat(25_000) },
      { type: "embed", url: "a".repeat(24_800) },
      { type: "photo", caption: "a".repeat(length) },
    ];

    expect(takes(...cards(200))).toBe(true);
    expect(takes(...cards(201))).toBe(false);
  });

  it("refuses a text whose JSON is over a million characters", () => {
    const paragraphs = Array.from({ length: 40_000 }, () => ({
      type: "paragraph",
      children: [],
    }));

    expect(takes(...paragraphs)).toBe(false);
  });
});
