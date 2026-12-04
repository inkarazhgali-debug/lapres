import type { TextStreamPart, ToolSet } from "ai";

type StreamPart = TextStreamPart<ToolSet>;

/**
 * Buffers initial stream control events until the first text delta or error
 * arrives so upstream provider failures can return HTTP 502 before headers
 * flush. Shared by /api/recommend and /api/ask.
 */
export async function startVerifiedStream(
  source: ReadableStream<StreamPart>
): Promise<ReadableStream<StreamPart>> {
  const reader = source.getReader();
  const buffered: StreamPart[] = [];

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      if (value.type === "error") {
        throw value.error instanceof Error
          ? value.error
          : new Error("Upstream AI stream error");
      }

      buffered.push(value);

      if (value.type === "text-delta") {
        break;
      }
    }
  } catch (err) {
    await reader.cancel().catch(() => {});
    throw err;
  }

  return new ReadableStream<StreamPart>({
    start(controller) {
      for (const chunk of buffered) {
        controller.enqueue(chunk);
      }
    },
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        controller.close();
        return;
      }
      controller.enqueue(value);
    },
    async cancel(reason) {
      await reader.cancel(reason);
    },
  });
}
