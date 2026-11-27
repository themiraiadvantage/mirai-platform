const { test } = require("node:test");
const assert = require("node:assert/strict");
const { plotInput } = require("../dist/property/property.validation");
const details = {
  plans: ["Outright"],
  latitude: 6.5,
  longitude: 3.5,
  siteStatus: "Pending",
  docSummary: "",
  notes: "",
};
test("drone footage accepts supported links and remains optional", () => {
  assert.deepEqual(plotInput.shape.details.parse(details).droneFootage, []);
  for (const url of [
    "https://youtu.be/abcdefghijk",
    "https://www.youtube.com/watch?v=abcdefghijk",
    "https://vimeo.com/1234567/abcdef",
    "https://cdn.example.com/tour.mp4?token=test",
    "https://cdn.example.com/tour.webm",
  ]) {
    assert.equal(
      plotInput.shape.details.parse({ ...details, droneFootage: [{ title: "Aerial tour", url }] })
        .droneFootage[0].url,
      url,
    );
  }
});
test("drone footage rejects unsafe or unsupported URLs and excessive videos", () => {
  for (const url of [
    "javascript:alert(1)",
    "http://example.com/tour.mp4",
    "https://youtube.com.evil.example/watch?v=abcdefghijk",
    "https://example.com/page",
    "https://user:secret@example.com/tour.mp4",
    "https://youtu.be/invalid",
  ]) {
    assert.equal(
      plotInput.shape.details.safeParse({ ...details, droneFootage: [{ title: "Tour", url }] })
        .success,
      false,
    );
  }
  assert.equal(
    plotInput.shape.details.safeParse({
      ...details,
      droneFootage: Array.from({ length: 7 }, () => ({
        title: "Tour",
        url: "https://youtu.be/abcdefghijk",
      })),
    }).success,
    false,
  );
  assert.equal(
    plotInput.shape.details.safeParse({
      ...details,
      droneFootage: [{ title: "", url: "https://youtu.be/abcdefghijk" }],
    }).success,
    false,
  );
});
