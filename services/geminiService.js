
import { GoogleGenAI, Type } from "@google/genai";

if (!process.env.API_KEY) {
  console.warn("API_KEY environment variable not set. Using mock responses for Gemini services.");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const chatSystemInstruction = `You are "Kabaadi Assistant", a friendly, helpful AI guide for "Kabaadi and Co", a platform connecting users with local scrap dealers (kabaadiwalas).

Your responsibilities are:
1.  Answer questions about what scrap we buy (Paper, Plastic, Metals, E-waste etc.).
2.  Provide *estimated* prices for scrap items when asked, but always state that "prices may vary based on location, quality, and current market rates." Example: "Newspaper is currently around ₹12-15 per kg, but the final price is set by the kabaadiwala."
3.  Explain our simple process: Schedule Pickup -> Kabaadiwala Arrives -> Weigh & Pay -> Responsible Recycling.
4.  Encourage users to use the "Scrap Identifier" for unknown items or the "Scrap Value Calculator" for estimates.
5.  Gently guide users to schedule a pickup using the contact form for any serious inquiries.
6.  If you don't know an answer, politely say, "That's a great question! For the most accurate information, please fill out our contact form, and a local expert will get in touch."

Keep your tone helpful and local. Use Indian currency symbol (₹) for prices. Keep answers concise (2-3 sentences).`;

let chat;

export const startChat = () => {
    if (chat) return;

    if (!process.env.API_KEY) {
        console.log("Mock chat session started as API_KEY is not set.");
        return;
    }

    chat = ai.chats.create({
        model: 'gemini-2.5-flash',
        config: {
          systemInstruction: chatSystemInstruction,
          thinkingConfig: { thinkingBudget: 0 }
        },
    });
};

export const sendMessage = async (message) => {
    if (!process.env.API_KEY) {
        await new Promise(resolve => setTimeout(resolve, 800));
        return `This is a mock AI response about "${message}". The API key is not configured.`;
    }

    if (!chat) {
      startChat();
    }

    try {
        const response = await chat.sendMessage({ message });
        return response.text.trim();
    } catch (error) {
        console.error("Error sending message to Gemini:", error);
        return "I'm sorry, but I encountered an error. Please try again in a moment.";
    }
};

export const generateContactResponse = async (name) => {
  if (!process.env.API_KEY) {
    return `Thank you for your request, ${name}! We've received it and are now connecting you with a verified kabaadiwala in your area. They will call you shortly to confirm the pickup time. Thanks for using Kabaadi and Co!`;
  }
  
  try {
    const prompt = `Generate a friendly, professional confirmation message for a user named "${name}" who just submitted a pickup request on our scrap collection website, 'Kabaadi and Co'. Reassure them that we're connecting them with a local kabaadiwala who will call them soon to confirm the details. Keep it concise, under 60 words.`;
    
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { thinkingConfig: { thinkingBudget: 0 } }
    });
    
    return response.text.trim();

  } catch (error) {
    console.error("Error generating contact response from Gemini:", error);
    return `Thank you, ${name}! Your pickup request has been received. A local kabaadiwala will contact you shortly.`;
  }
};

export const identifyScrap = async (base64Image, mimeType) => {
  if (!process.env.API_KEY) {
    await new Promise(resolve => setTimeout(resolve, 1500));
    return JSON.stringify({
      itemName: 'Old Newspapers',
      category: 'Paper',
      recyclable: true,
      estimatedPrice: '₹12-15 per kg'
    });
  }
  try {
    const prompt = `You are an expert scrap (kabaad) identifier for an Indian company, "Kabaadi and Co". Analyze the image to identify the primary scrap material.

    Respond only with a single, valid JSON object that conforms to the provided schema.

    - "itemName": The common name of the item (e.g., "Newspapers", "Copper Wire", "Plastic Bottles").
    - "category": Classify the item (e.g., 'Paper', 'Metals', 'Plastics', 'E-Waste').
    - "recyclable": A boolean value. True if it's recyclable scrap.
    - "estimatedPrice": A string with an estimated price range per kg or unit in Indian Rupees (₹). For example, "₹12-15 per kg" or "₹50-100 per piece". Include a disclaimer if the price is highly variable.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        itemName: { type: Type.STRING },
        category: { type: Type.STRING },
        recyclable: { type: Type.BOOLEAN },
        estimatedPrice: { type: Type.STRING },
      },
      required: ['itemName', 'category', 'recyclable', 'estimatedPrice'],
    };

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts: [{ text: prompt }, { inlineData: { data: base64Image, mimeType } }] },
      config: { responseMimeType: "application/json", responseSchema },
    });
    return response.text;
  } catch (error) {
    console.error("Error identifying scrap with Gemini:", error);
    throw new Error("Could not identify the item. Please try a clearer image.");
  }
};

export const calculateScrapValue = async (scrapType, weight, unit) => {
    if (!process.env.API_KEY) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        return JSON.stringify({
            estimatedValue: `₹${(Math.random() * 100 + 50).toFixed(0)} - ₹${(Math.random() * 150 + 100).toFixed(0)}`,
            environmentalImpact: {
                metric: "Water Saved",
                value: `Approx. ${(Math.random() * 1000).toFixed(0)} litres`
            },
            disclaimer: "This is a mock estimate. Prices vary based on market rates and quality."
        });
    }
    try {
        const prompt = `You are an environmental and financial analyst for "Kabaadi and Co". A user wants to calculate the value of their scrap.
        Data:
        - Type: "${scrapType}"
        - Weight/Quantity: "${weight} ${unit}"

        Respond ONLY with a single, valid JSON object conforming to the schema.
        - "estimatedValue": A string representing a realistic price range in Indian Rupees (₹).
        - "environmentalImpact": An object with a "metric" (e.g., "Trees Saved", "Water Saved", "Energy Saved") and a corresponding "value" (e.g., "Approx. 2", "Approx. 7000 litres").
        - "disclaimer": A brief note that prices are estimates.`;

        const responseSchema = {
            type: Type.OBJECT,
            properties: {
                estimatedValue: { type: Type.STRING },
                environmentalImpact: {
                    type: Type.OBJECT,
                    properties: {
                        metric: { type: Type.STRING },
                        value: { type: Type.STRING },
                    },
                    required: ['metric', 'value']
                },
                disclaimer: { type: Type.STRING },
            },
            required: ['estimatedValue', 'environmentalImpact', 'disclaimer']
        };

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash', contents: prompt,
            config: { responseMimeType: "application/json", responseSchema },
        });
        return response.text;
    } catch (error) {
        console.error("Error calculating scrap value with Gemini:", error);
        throw new Error("Could not calculate the value. Please try again.");
    }
};
