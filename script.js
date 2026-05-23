const API_ENDPOINTS = [
  "https://lt.dialectapp.org/translate",
  "https://translate.fedilab.app/translate",
  "https://de.libretranslate.com/translate",
  "https://libretranslate.com/translate",
];

let preferredEndpoint = API_ENDPOINTS[0];

const translatorForm = document.getElementById("translatorForm");
const sourceText = document.getElementById("sourceText");
const translatedText = document.getElementById("translatedText");
const sourceLanguage = document.getElementById("sourceLanguage");
const targetLanguage = document.getElementById("targetLanguage");
const translateButton = document.getElementById("translateButton");
const copyButton = document.getElementById("copyButton");
const clearButton = document.getElementById("clearButton");
const swapButton = document.getElementById("swapButton");
const loader = document.getElementById("loader");
const message = document.getElementById("message");
const characterCounter = document.getElementById("characterCounter");
const translationLength = document.getElementById("translationLength");
const statusBadge = document.getElementById("statusBadge");

const controlsToToggle = [
  sourceText,
  sourceLanguage,
  targetLanguage,
  translateButton,
  copyButton,
  clearButton,
  swapButton,
];

function updateCharacterCounter() {
  const length = sourceText.value.length;
  characterCounter.textContent = `${length} / 2000 characters`;
}

function updateTranslationLength() {
  const length = translatedText.value.length;
  translationLength.textContent = `${length} characters`;
}

function setLoadingState(isLoading) {
  controlsToToggle.forEach((element) => {
    element.disabled = isLoading;
  });

  loader.classList.toggle("active", isLoading);
  loader.setAttribute("aria-hidden", String(!isLoading));
  statusBadge.textContent = isLoading ? "Translating..." : "Ready";
}

function setMessage(text, type) {
  message.textContent = text;
  message.className = "message";

  if (type) {
    message.classList.add(type);
  }
}

function getApiErrorMessage(errorPayload) {
  const text =
    typeof errorPayload?.error === "string"
      ? errorPayload.error.toLowerCase()
      : "";

  if (text.includes("api key") || text.includes("api-schlussel") || text.includes("api-schlüssel")) {
    return "This endpoint requires an API key. The app will try another LibreTranslate server.";
  }

  return "Translation request failed on this endpoint.";
}

function getEndpointOrder() {
  const uniqueEndpoints = new Set([preferredEndpoint, ...API_ENDPOINTS]);
  return Array.from(uniqueEndpoints);
}

async function requestTranslation(payload) {
  let lastError = new Error("Translation failed on all endpoints.");

  for (const endpoint of getEndpointOrder()) {
    try {
      // Use URL-encoded payload to avoid CORS preflight where possible.
      const body = new URLSearchParams({
        q: payload.q,
        source: payload.source,
        target: payload.target,
        format: payload.format,
      });

      const response = await fetch(endpoint, {
        method: "POST",
        body,
      });

      let data = null;
      try {
        data = await response.json();
      } catch (parseError) {
        data = null;
      }

      if (!response.ok) {
        lastError = new Error(getApiErrorMessage(data));
        continue;
      }

      if (!data || !data.translatedText) {
        lastError = new Error("No translated text was returned by the endpoint.");
        continue;
      }

      preferredEndpoint = endpoint;

      return {
        translatedText: data.translatedText,
        endpoint,
      };
    } catch (error) {
      // Network and CORS failures are endpoint-specific, so continue fallback.
      lastError = error;
    }
  }

  throw lastError;
}

async function translateText(event) {
  event.preventDefault();

  const textToTranslate = sourceText.value.trim();
  const source = sourceLanguage.value;
  const target = targetLanguage.value;

  if (!textToTranslate) {
    setMessage("Please enter text before translating.", "error");
    sourceText.focus();
    return;
  }

  if (source === target) {
    setMessage("Source and target languages are the same. Please choose different languages.", "error");
    return;
  }

  setLoadingState(true);
  setMessage("", "");

  try {
    const result = await requestTranslation({
      q: textToTranslate,
      source,
      target,
      format: "text",
    });

    translatedText.value = result.translatedText;
    updateTranslationLength();
    setMessage("Translation completed successfully.", "success");
    statusBadge.textContent = "Online";
  } catch (error) {
    translatedText.value = "";
    updateTranslationLength();
    setMessage("Could not reach a working translation endpoint. Please try again later.", "error");
    statusBadge.textContent = "Offline";
    console.error("Translation error:", error);
  } finally {
    setLoadingState(false);
  }
}

async function copyTranslation() {
  const output = translatedText.value.trim();

  if (!output) {
    setMessage("There is no translated text to copy yet.", "error");
    return;
  }

  try {
    await navigator.clipboard.writeText(output);
    setMessage("Translated text copied to clipboard.", "success");
  } catch (error) {
    setMessage("Could not copy automatically. Please copy manually.", "error");
    console.error("Clipboard error:", error);
  }
}

function clearAllText() {
  sourceText.value = "";
  translatedText.value = "";
  updateCharacterCounter();
  updateTranslationLength();
  setMessage("Input and output areas have been cleared.", "success");
  sourceText.focus();
}

function swapLanguagesAndText() {
  const currentSourceLanguage = sourceLanguage.value;
  sourceLanguage.value = targetLanguage.value;
  targetLanguage.value = currentSourceLanguage;

  const currentSourceText = sourceText.value;
  sourceText.value = translatedText.value;
  translatedText.value = currentSourceText;

  updateCharacterCounter();
  updateTranslationLength();
  setMessage("Languages and text swapped.", "success");
}

translatorForm.addEventListener("submit", translateText);
sourceText.addEventListener("input", updateCharacterCounter);
copyButton.addEventListener("click", copyTranslation);
clearButton.addEventListener("click", clearAllText);
swapButton.addEventListener("click", swapLanguagesAndText);

// Initialize counters for first page load.
updateCharacterCounter();
updateTranslationLength();
