import { pipeline, env } from "@huggingface/transformers";

// Browser-only local inference (never downloads from or uploads audio to CareerSphere servers)
env.allowLocalModels = false;
env.useBrowserCache = true;

const MODEL_ID = "Xenova/whisper-small";
let transcriberPromise = null;
let activeDevice = "";

async function detectDevice() {
  if (typeof navigator !== "undefined" && navigator.gpu) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) return "webgpu";
    } catch {
      // fall back to WASM
    }
  }
  return "wasm";
}

async function getTranscriber() {
  if (!transcriberPromise) {
    transcriberPromise = (async () => {
      const preferred = await detectDevice();
      const attempts = preferred === "webgpu" ? ["webgpu", "wasm"] : ["wasm"];
      let lastError = null;

      for (const device of attempts) {
        try {
          self.postMessage({ type: "status", status: "loading-model", device });
          const instance = await pipeline("automatic-speech-recognition", MODEL_ID, {
            device,
            dtype: device === "webgpu" ? "fp32" : "q8",
            progress_callback: (info) => {
              if (info?.status === "progress") {
                const percent =
                  typeof info.progress === "number"
                    ? Math.round(info.progress)
                    : info.total
                      ? Math.round((info.loaded / info.total) * 100)
                      : 0;
                self.postMessage({
                  type: "progress",
                  file: info.file || "",
                  progress: Math.min(100, Math.max(0, percent)),
                });
              }
            },
          });
          activeDevice = device;
          self.postMessage({ type: "ready", device, model: MODEL_ID });
          return instance;
        } catch (err) {
          lastError = err;
        }
      }
      transcriberPromise = null;
      throw lastError || new Error("Unable to initialize Whisper speech recognition model.");
    })();
  }
  return transcriberPromise;
}

self.addEventListener("message", async (event) => {
  const { type, id, audio, language = "en" } = event.data || {};
  if (type === "preload") {
    try {
      await getTranscriber();
    } catch (err) {
      self.postMessage({
        type: "error",
        id,
        message: err?.message || "Failed to load speech recognition model.",
      });
    }
    return;
  }

  if (type !== "transcribe") return;

  try {
    const transcriber = await getTranscriber();
    self.postMessage({ type: "status", id, status: "processing", device: activeDevice });

    const langMap = { en: "english", hi: "hindi", gu: "gujarati" };
    const whisperLanguage = langMap[language] || "english";

    const output = await transcriber(audio, {
      language: whisperLanguage,
      task: "transcribe", // Preserve original language; never auto-translate
      chunk_length_s: 30,
      stride_length_s: 5,
    });

    const text = String(output?.text || "").trim();
    self.postMessage({ type: "result", id, text, language, device: activeDevice });
  } catch (err) {
    self.postMessage({
      type: "error",
      id,
      message: err?.message || "Unable to transcribe audio locally.",
    });
  }
});
