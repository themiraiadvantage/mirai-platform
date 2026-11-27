import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { droneVideoSource } from "./drone-footage";
import { DroneVideoPlayer } from "@/components/mirai/DroneVideoPlayer";
afterEach(cleanup);
it("uses approved embed hosts and preserves signed direct-video links", () => {
  expect(droneVideoSource("https://youtu.be/abcdefghijk")).toEqual({
    kind: "embed",
    src: "https://www.youtube-nocookie.com/embed/abcdefghijk",
  });
  expect(droneVideoSource("https://vimeo.com/1234567/abcdef")).toEqual({
    kind: "embed",
    src: "https://player.vimeo.com/video/1234567?h=abcdef",
  });
  expect(droneVideoSource("https://cdn.example.com/tour.mp4?token=test")?.src).toBe(
    "https://cdn.example.com/tour.mp4?token=test",
  );
  expect(droneVideoSource("javascript:alert(1)")).toBeNull();
  expect(droneVideoSource("https://youtube.com.evil.example/watch?v=abcdefghijk")).toBeNull();
});
it("loads the embedded player when the buyer chooses to watch", () => {
  render(
    <DroneVideoPlayer footage={{ title: "Aerial tour", url: "https://youtu.be/abcdefghijk" }} />,
  );
  expect(screen.queryByTitle("Aerial tour")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Watch Aerial tour" }));
  expect(screen.getByTitle("Aerial tour")).toHaveAttribute(
    "src",
    "https://www.youtube-nocookie.com/embed/abcdefghijk",
  );
});
