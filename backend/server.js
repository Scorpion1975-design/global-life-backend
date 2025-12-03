const express = require('express');
const cors = require('cors');
const { GoogleGenAI, Type } = require("@google/genai");
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
    origin: '*', // Production'da Netlify URL'inizi buraya yazın: 'https://siteniz.netlify.app'
    methods: ['GET', 'POST']
}));
app.use(express.json());

// Initialize Gemini
// Render.com'da Environment Variable olarak GEMINI_API_KEY eklemeyi unutmayın.
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// --- ROUTES ---

// 1. Get City Details
app.post('/api/city-details', async (req, res) => {
    try {
        const { cityName, region } = req.body;
        
        const prompt = `
            You are an expert in Global Real Estate and Cost of Living.
            Estimate the monthly cost of living for ${cityName} (${region}) for the year 2025.
            
            TARGET AUDIENCE: Resident Immigrant (Not tourist). Living standard: "Medium".
            CRITICAL: Prices for LONG-TERM (12-month lease) housing. No Airbnb.
            
            Return JSON ONLY.
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        baseRent: { type: Type.NUMBER },
                        baseGroceries: { type: Type.NUMBER },
                        baseTransport: { type: Type.NUMBER },
                        baseUtilities: { type: Type.NUMBER },
                        baseChildCost: { type: Type.NUMBER },
                        currency: { type: Type.STRING },
                        exchangeRate: { type: Type.NUMBER },
                        lat: { type: Type.NUMBER },
                        lng: { type: Type.NUMBER },
                        avgTempHigh: { type: Type.NUMBER },
                        avgTempLow: { type: Type.NUMBER },
                        safetyIndex: { type: Type.NUMBER },
                        internetSpeed: { type: Type.NUMBER },
                        population: { type: Type.STRING },
                        qualityScore: { type: Type.NUMBER },
                        spokenLanguages: { type: Type.STRING },
                        englishProficiency: { type: Type.STRING }
                    }
                }
            }
        });

        const data = JSON.parse(response.text);
        // Add ID logic
        data.id = cityName.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, '');
        data.name = cityName;
        data.region = region;
        // Default fallbacks
        data.stats = {
            avgTempHigh: data.avgTempHigh || 25,
            avgTempLow: data.avgTempLow || 10,
            safetyIndex: data.safetyIndex || 60,
            internetSpeed: data.internetSpeed || 50,
            population: data.population || 'Unknown',
            qualityScore: data.qualityScore || 7,
            spokenLanguages: data.spokenLanguages || 'Local',
            englishProficiency: data.englishProficiency || 'Moderate'
        };

        res.json(data);
    } catch (error) {
        console.error("API Error:", error);
        res.status(500).json({ error: "Failed to fetch city data" });
    }
});

// 2. Get Country Cities
app.post('/api/country-cities', async (req, res) => {
    try {
        const { countryName, region } = req.body;

        const prompt = `
            List 20 major cities in ${countryName}. 
            Return JSON with: Name, Latitude, Longitude, Currency Code, Financial Breakdown AND City Stats.
            Rent MUST be Long-Term residential.
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            name: { type: Type.STRING },
                            lat: { type: Type.NUMBER },
                            lng: { type: Type.NUMBER },
                            currency: { type: Type.STRING },
                            baseRent: { type: Type.NUMBER },
                            baseGroceries: { type: Type.NUMBER },
                            baseTransport: { type: Type.NUMBER },
                            baseUtilities: { type: Type.NUMBER },
                            baseChildCost: { type: Type.NUMBER },
                            avgTempHigh: { type: Type.NUMBER },
                            avgTempLow: { type: Type.NUMBER },
                            safetyIndex: { type: Type.NUMBER },
                            internetSpeed: { type: Type.NUMBER },
                            population: { type: Type.STRING },
                            spokenLanguages: { type: Type.STRING },
                            englishProficiency: { type: Type.STRING }
                        }
                    }
                }
            }
        });

        const list = JSON.parse(response.text);
        // Map to frontend structure
        const mappedList = list.map(item => ({
            id: item.name.toLowerCase().replace(/\s+/g, '-'),
            name: item.name,
            region: region,
            baseRent: item.baseRent || 0,
            baseGroceries: item.baseGroceries || 0,
            baseTransport: item.baseTransport || 0,
            baseUtilities: item.baseUtilities || 0,
            baseChildCost: item.baseChildCost || 0,
            currency: item.currency ? item.currency.toUpperCase() : 'USD',
            exchangeRate: 1,
            lat: item.lat,
            lng: item.lng,
            isPartial: false,
            stats: {
                avgTempHigh: item.avgTempHigh || 25,
                avgTempLow: item.avgTempLow || 10,
                safetyIndex: item.safetyIndex || 50,
                internetSpeed: item.internetSpeed || 30,
                population: item.population || 'Unknown',
                qualityScore: (item.safetyIndex || 50) > 70 ? 8 : 6,
                spokenLanguages: item.spokenLanguages || 'Local',
                englishProficiency: item.englishProficiency || 'Moderate'
            }
        }));

        res.json(mappedList);

    } catch (error) {
        console.error("API Error:", error);
        res.status(500).json({ error: "Failed to fetch country data" });
    }
});

// 3. Get City Guide
app.post('/api/guide', async (req, res) => {
    try {
        const { cityName, topic } = req.body;
        
        const prompt = `
            Act as a Local Relocation Expert for ${cityName}. 
            Create a detailed guide about the topic: ${topic}.
            Return a JSON ARRAY of objects: [{ "title": "...", "content": "..." }]
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            title: { type: Type.STRING },
                            content: { type: Type.STRING },
                        }
                    }
                }
            }
        });

        res.json(JSON.parse(response.text));
    } catch (error) {
        res.status(500).json([{ title: "Error", content: "Could not generate guide." }]);
    }
});

// 4. Chat
app.post('/api/chat', async (req, res) => {
    try {
        const { cityName, userMessage, contextData, history } = req.body;

        const systemContext = `
            You are a helpful City Assistant for ${cityName}. 
            Data: Rent $${contextData.rent}, Safety ${contextData.safety}/100.
            Role: Answer questions about living in ${cityName}.
        `;

        const recentHistory = history.slice(-5).map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`).join('\n');

        const fullPrompt = `
            ${systemContext}
            CHAT HISTORY: ${recentHistory}
            User: ${userMessage}
            Assistant:
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: fullPrompt,
        });

        res.json({ text: response.text });
    } catch (error) {
        res.status(500).json({ text: "Error connecting to AI." });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});