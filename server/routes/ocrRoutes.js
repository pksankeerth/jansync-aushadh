const express = require("express");
const router = express.Router();

/**
 * GET /api/ocr/status
 * Checks if Gemini Vision API key is configured
 */
router.get("/status", (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    const hasKey = Boolean(apiKey && apiKey.trim() !== "" && apiKey !== "your_gemini_api_key_here");
    res.json({
        available: hasKey,
        provider: hasKey ? "gemini" : "local_multipass",
        model: "gemini-3.8-flash"
    });
});

/**
 * POST /api/ocr/handwriting
 * Enhances handwriting recognition using Gemini Vision API REST endpoint
 * Gracefully falls back if GEMINI_API_KEY is not set.
 * Returns 502 with detailed error if Gemini API fails.
 */
router.post("/handwriting", async (req, res) => {
    try {
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey || apiKey.trim() === "" || apiKey === "your_gemini_api_key_here") {
            return res.status(200).json({
                success: false,
                available: false,
                reason: "NO_API_KEY",
                fallbackMode: "local_multipass",
                message: "Gemini Vision is not configured. Switching to multi-pass local handwriting engine (PSM 6 + PSM 11)."
            });
        }

        const { image } = req.body;
        if (!image || typeof image !== "string") {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid base64 prescription image."
            });
        }

        // Parse base64 Data URL or raw base64 string
        let mimeType = "image/jpeg";
        let base64Data = image;

        if (image.startsWith("data:")) {
            const match = image.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
            if (match) {
                mimeType = match[1];
                base64Data = match[2];
            } else {
                base64Data = image.split(",")[1] || image;
            }
        }

        // Primary model: gemini-3.8-flash, with automatic fallback to gemini-3-flash-preview for high-demand spikes
        const candidateModels = ["gemini-3.8-flash", "gemini-3-flash-preview"];

        const prompt = `You are an expert Indian clinical pharmacist reading a doctor's handwritten or printed prescription. Extract ONLY the prescribed pharmaceutical medicines (tablets, capsules, syrups, drops, inhalers, creams, injections). Rules: (1) Expand Indian shorthand prefixes cleanly (e.g. 'T. Mobizox' -> 'Mobizox', 'C. Pan-D' or 'C. PAND' -> 'Pan-D', 'Syp.' -> syrup name). (2) Preserve brand strength numbers (e.g. 'Pantocid 40', 'Dolo 650', 'Augmentin 625'). (3) Completely IGNORE clinic headers, doctor lists, patient name/age, diagnosis notes, dosing schedules (1-0-1, BD, SOS, 5 days, A/F, B/F), and non-medicine lifestyle advice (e.g. 'Hot pack', 'Rest', 'Physiotherapy'). (4) Return ONLY a clean newline-separated list of medicine names with no numbering, bullets, markdown, or commentary. If no medicines are legible, return 'NONE'.`;

        let extractedText = null;
        let usedModel = candidateModels[0];
        let lastError = null;

        for (const model of candidateModels) {
            try {
                const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

                const requestBody = {
                    contents: [
                        {
                            parts: [
                                { text: prompt },
                                {
                                    inlineData: {
                                        mimeType: mimeType,
                                        data: base64Data
                                    }
                                }
                            ]
                        }
                    ],
                    generationConfig: {
                        temperature: 0.1,
                        maxOutputTokens: 1024
                    }
                };

                const timeoutMs = model === "gemini-3.8-flash" ? 5000 : 15000;
                const response = await fetch(endpoint, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(requestBody),
                    signal: AbortSignal.timeout(timeoutMs)
                });

                if (response.ok) {
                    const data = await response.json();
                    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (typeof text === "string") {
                        const trimmedText = text.trim();
                        // If model returned 'NONE', treat as empty list
                        extractedText = trimmedText.toUpperCase() === "NONE" ? "" : trimmedText;
                        usedModel = model;
                        break;
                    }
                } else {
                    const errData = await response.json().catch(() => ({}));
                    lastError = errData.error?.message || `HTTP ${response.status}: ${response.statusText}`;
                    console.warn(`Gemini model ${model} returned error:`, lastError);
                }
            } catch (netErr) {
                lastError = netErr.message;
                console.warn(`Gemini model ${model} network error:`, lastError);
            }
        }

        // If all candidate Gemini models failed with API errors, surface real error in 502
        if (extractedText === null) {
            return res.status(502).json({
                success: false,
                available: true,
                reason: "GEMINI_API_ERROR",
                message: `Gemini Vision API error: ${lastError || "Could not transcribe prescription image."}`
            });
        }

        return res.status(200).json({
            success: true,
            available: true,
            model: usedModel,
            rawText: extractedText
        });
    } catch (err) {
        console.error("OCR handwriting route exception:", err);
        return res.status(500).json({
            success: false,
            message: "Internal server error while processing prescription image.",
            error: err.message
        });
    }
});

module.exports = router;
