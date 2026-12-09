import os
from io import BytesIO

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from PIL import Image

app = FastAPI(title="FindIQ AI Service")
MODELS = {
    "clip": None,
    "sentence": None,
    "clip_processor": None,
    "models_loaded": False,
}


def require_secret(x_service_secret: str | None) -> None:
    expected = os.getenv("AI_SERVICE_SECRET")
    if expected and x_service_secret != expected:
        raise HTTPException(status_code=401, detail="Invalid service secret.")


@app.get("/health")
async def health():
    return {
        "success": True,
        "modelsLoaded": MODELS["models_loaded"],
        "models": {
            "clip": "openai/clip-vit-base-patch32",
            "sentence": "sentence-transformers/all-MiniLM-L6-v2",
        },
    }


@app.post("/embed-text")
async def embed_text(
    text: str = Form(...),
    x_service_secret: str | None = Header(default=None),
):
    require_secret(x_service_secret)
    try:
        from sentence_transformers import SentenceTransformer
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Sentence Transformer runtime unavailable.") from exc

    if MODELS["sentence"] is None:
        MODELS["sentence"] = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
        MODELS["models_loaded"] = True
    embedding = MODELS["sentence"].encode(text, normalize_embeddings=True).tolist()
    return {
        "textEmbedding": embedding,
        "modelIdentifier": "sentence-transformers/all-MiniLM-L6-v2",
        "modelVersion": "pretrained",
    }


@app.post("/analyze-item")
async def analyze_item(
    image: UploadFile = File(...),
    text: str = Form(default=""),
    x_service_secret: str | None = Header(default=None),
):
    require_secret(x_service_secret)
    image_data = await image.read()
    if len(image_data) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image exceeds the 5 MB limit.")
    try:
        pil_image = Image.open(BytesIO(image_data))
        pil_image.verify()
    except Exception as exc:
        raise HTTPException(status_code=415, detail="Invalid image data.") from exc

    try:
        import torch
        from transformers import CLIPModel, CLIPProcessor
        from sentence_transformers import SentenceTransformer
    except Exception as exc:
        raise HTTPException(status_code=503, detail="ML runtime unavailable; Express fallback remains active.") from exc

    if MODELS["clip"] is None:
        model_id = "openai/clip-vit-base-patch32"
        MODELS["clip_processor"] = CLIPProcessor.from_pretrained(model_id)
        MODELS["clip"] = CLIPModel.from_pretrained(model_id)
        MODELS["clip"].eval()
    if MODELS["sentence"] is None:
        MODELS["sentence"] = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
    pil_image = Image.open(BytesIO(image_data)).convert("RGB")
    with torch.inference_mode():
        image_inputs = MODELS["clip_processor"](images=pil_image, return_tensors="pt")
        image_embedding = MODELS["clip"].get_image_features(**image_inputs)
        image_embedding = torch.nn.functional.normalize(image_embedding, p=2, dim=-1)[0].tolist()
        text_inputs = MODELS["clip_processor"](text=[text], return_tensors="pt", padding=True)
        text_embedding = MODELS["clip"].get_text_features(**text_inputs)
        text_embedding = torch.nn.functional.normalize(text_embedding, p=2, dim=-1)[0].tolist()

    sentence_embedding = MODELS["sentence"].encode(text, normalize_embeddings=True).tolist()
    return {
        "imageEmbedding": image_embedding,
        "textEmbedding": sentence_embedding,
        "clipTextEmbedding": text_embedding,
        "inferredCategory": "",
        "inferredObjectType": "",
        "dominantColors": [],
        "modelIdentifier": "openai/clip-vit-base-patch32",
        "modelVersion": "pretrained",
    }
