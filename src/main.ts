import "./style.css";

// get the current theme from the URL
const searchParams = new URLSearchParams(window.location.search);
document.body.dataset.theme = searchParams.get("theme") ?? "light";

const settingsSection = document.getElementById("settings-section") as HTMLDetailsElement;
const endpointUrlInput = document.getElementById("endpoint-url") as HTMLInputElement;
const endpointStatus = document.getElementById("endpoint-status") as HTMLSpanElement;
const apiKeyInput = document.getElementById("api-key") as HTMLInputElement;
const modelSelect = document.getElementById("model") as HTMLSelectElement;
const fetchModelsButton = document.getElementById("fetch-models") as HTMLButtonElement;
const modelStatus = document.getElementById("model-status") as HTMLDivElement;
const textInput = document.getElementById("text-input") as HTMLTextAreaElement;
const generateImageButton = document.getElementById("generate-image") as HTMLButtonElement;
const imageOutput = document.getElementById("image-output") as HTMLDivElement;

let endpointValidated = false;
let connectionValidated = false;
let autoFetchTimeout: number | null = null;

function validateEndpoint() {
  const url = endpointUrlInput.value.trim();
  if (!url) {
    endpointValidated = false;
    connectionValidated = false;
    endpointStatus.textContent = "";
    endpointStatus.style.color = "";
    return false;
  }

  try {
    new URL(url);
    endpointValidated = true;
    endpointStatus.textContent = "✓ Valid URL - Testing connection...";
    endpointStatus.style.color = "orange";
    testConnection(url);
    return true;
  } catch {
    endpointValidated = false;
    connectionValidated = false;
    endpointStatus.textContent = "✗ Invalid URL";
    endpointStatus.style.color = "red";
    return false;
  }
}

async function testConnection(url: string) {
  try {
    // Try to fetch from the base URL or a common health endpoint
    const testUrls = [`${url}/health`, `${url}/status`, url];
    let connected = false;

    for (const testUrl of testUrls) {
      try {
        await fetch(testUrl, {
          method: 'HEAD',
          mode: 'no-cors' // Allow cross-origin requests
        });
        connected = true;
        break;
      } catch {
        // Continue to next URL
      }
    }

    if (connected) {
      connectionValidated = true;
      endpointStatus.textContent = "✓ Connected";
      endpointStatus.style.color = "green";
    } else {
      connectionValidated = false;
      endpointStatus.textContent = "✓ Valid URL - Connection failed";
      endpointStatus.style.color = "orange";
    }
  } catch {
    connectionValidated = false;
    endpointStatus.textContent = "✓ Valid URL - Connection failed";
    endpointStatus.style.color = "orange";
  }
  updateUIState();
}

function autoFetchModels() {
  if (autoFetchTimeout) {
    clearTimeout(autoFetchTimeout);
  }
  autoFetchTimeout = window.setTimeout(() => {
    const url = endpointUrlInput.value;
    const apiKey = apiKeyInput.value;
    if (url && endpointValidated) {
      fetchModels(url, apiKey || undefined);
    }
  }, 1000); // Debounce for 1 second
}

function fetchModels(url: string, apiKey?: string) {
  fetchModelsButton.disabled = true;
  fetchModelsButton.textContent = "Fetching...";
  modelStatus.textContent = "Fetching models...";
  modelStatus.style.color = "orange";

  parent.postMessage({
    type: "fetch-models",
    url,
    apiKey
  }, "*");
}

function updateUIState() {
  const isValid = endpointValidated && connectionValidated && modelSelect.value;
  generateImageButton.disabled = !isValid;

  // Enable fetch models button when endpoint is valid
  fetchModelsButton.disabled = !endpointValidated;

  // Update model status based on current state
  updateModelStatus();

  // Update settings section appearance based on validation
  if (isValid) {
    settingsSection.classList.remove('invalid');
    settingsSection.classList.add('valid');
    settingsSection.open = false; // Collapse settings
  } else {
    settingsSection.classList.remove('valid');
    settingsSection.classList.add('invalid');
    settingsSection.open = true; // Expand settings
  }
}

function updateModelStatus() {
  const hasModels = modelSelect.options.length > 1; // More than just the placeholder option
  const selectedModel = modelSelect.value;

  if (!endpointValidated) {
    modelStatus.textContent = "Configure endpoint first";
    modelStatus.style.color = "#666";
  } else if (!connectionValidated) {
    modelStatus.textContent = "Testing connection...";
    modelStatus.style.color = "orange";
  } else if (!hasModels) {
    modelStatus.textContent = "Click 'Fetch Models' to load available models";
    modelStatus.style.color = "#666";
  } else if (hasModels && !selectedModel) {
    modelStatus.textContent = `${modelSelect.options.length - 1} models available - select one`;
    modelStatus.style.color = "blue";
  } else if (selectedModel) {
    modelStatus.textContent = `✓ Model "${selectedModel}" selected`;
    modelStatus.style.color = "green";
  }
}

endpointUrlInput.addEventListener("input", () => {
  validateEndpoint();
  updateUIState();
  autoFetchModels();
});

apiKeyInput.addEventListener("input", () => {
  autoFetchModels();
});

modelSelect.addEventListener("change", () => {
  updateUIState();
});

fetchModelsButton.addEventListener("click", () => {
  const url = endpointUrlInput.value;
  const apiKey = apiKeyInput.value;
  if (!url) {
    alert("Please provide an endpoint URL.");
    return;
  }
  fetchModels(url, apiKey || undefined);
});

generateImageButton.addEventListener("click", () => {
  const url = endpointUrlInput.value;
  const apiKey = apiKeyInput.value;
  const model = modelSelect.value;
  const prompt = textInput.value;
  if (!url || !model || !prompt) {
    alert("Please fill in all required fields.");
    return;
  }
  parent.postMessage({
    type: "generate-image",
    url,
    apiKey: apiKey || undefined,
    model,
    prompt
  }, "*");
});

// Listen plugin.ts messages
window.addEventListener("message", (event) => {
  if (event.data.source === "penpot") {
    document.body.dataset.theme = event.data.theme;
  } else if (event.data.type === "models-fetched") {
    modelSelect.innerHTML = '<option value="">Select a model...</option>';
    event.data.models.forEach((model: string) => {
      const option = document.createElement("option");
      option.value = model;
      option.textContent = model;
      modelSelect.appendChild(option);
    });
    fetchModelsButton.disabled = false;
    fetchModelsButton.textContent = "Fetch Models";
    updateUIState(); // This will call updateModelStatus
  } else if (event.data.type === "image-generated") {
    imageOutput.innerHTML = `<img src="${event.data.imageUrl}" alt="Generated image" style="max-width: 100%;">`;
  } else if (event.data.type === "error") {
    alert(`Error: ${event.data.message}`);
    // Reset button and status on error
    fetchModelsButton.disabled = false;
    fetchModelsButton.textContent = "Fetch Models";
    if (event.data.context === "fetch-models") {
      modelStatus.textContent = "✗ Failed to fetch models";
      modelStatus.style.color = "red";
      settingsSection.open = true;
    }
    updateUIState(); // Update other status elements
  }
});

// Initial validation
validateEndpoint();
updateUIState();
