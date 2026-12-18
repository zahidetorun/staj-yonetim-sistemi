FROM python:3.13-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-tur && rm -rf /var/lib/apt/lists/*
WORKDIR /uygulama
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY denetim ./denetim
RUN useradd --system calisan
USER calisan
ENV PYTHONDONTWRITEBYTECODE=1 OMP_THREAD_LIMIT=1
EXPOSE 8000
CMD ["uvicorn", "denetim.uygulama:uygulama", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--no-access-log"]
