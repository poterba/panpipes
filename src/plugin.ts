import OpenAI from 'openai';

penpot.ui.open("Panpipes", `?theme=${penpot.theme}`);

penpot.ui.onMessage<any>((message) => {
  if (typeof message === "string" && message === "create-text") {
    const text = penpot.createText("Hello world!");

    if (text) {
      text.x = penpot.viewport.center.x;
      text.y = penpot.viewport.center.y;

      penpot.selection = [text];
    }
  } else if (message.type === "fetch-models") {
    fetchModels(message.url, message.apiKey);
  } else if (message.type === "generate-image") {
    generateImage(message.url, message.model, message.prompt, message.apiKey);
  }
});

// Update the theme in the iframe
penpot.on("themechange", (theme) => {
  penpot.ui.sendMessage({
    source: "penpot",
    type: "themechange",
    theme,
  });
});

async function fetchModels(url: string, apiKey?: string) {
  try {
    const client = new OpenAI({
      apiKey: apiKey || 'dummy-key', // SDK requires apiKey, but we'll override baseURL
      baseURL: url,
      dangerouslyAllowBrowser: true // Allow running in browser environment
    });

    const models = await client.models.list();
    const modelIds = models.data.map(model => model.id);

    penpot.ui.sendMessage({
      type: "models-fetched",
      models: modelIds
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    penpot.ui.sendMessage({
      type: "error",
      message: `Failed to fetch models: ${errorMessage}`,
      context: "fetch-models"
    });
  }
}

async function generateImage(url: string, model: string, prompt: string, apiKey?: string) {
  try {
    const client = new OpenAI({
      apiKey: apiKey || 'dummy-key', // SDK requires apiKey, but we'll override baseURL
      baseURL: url,
      dangerouslyAllowBrowser: true // Allow running in browser environment
    });

    const response = await client.images.generate({
      model,
      prompt,
      n: 1,
      size: "1024x1024"
    });

    if (!response.data || response.data.length === 0) {
      throw new Error('No image data received from API');
    }

    const imageUrl = response.data[0].url;
    if (!imageUrl) {
      throw new Error('No image URL received from API');
    }

    penpot.ui.sendMessage({
      type: "image-generated",
      imageUrl
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    penpot.ui.sendMessage({
      type: "error",
      message: `Failed to generate image: ${errorMessage}`
    });
  }
}
