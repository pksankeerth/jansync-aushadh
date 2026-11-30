# JanSync Aushadh

> Explainable bioequivalence matching and PMBJP generic medicine substitution platform built with the MERN stack, Google Gemini Vision OCR, and OpenStreetMap.

## Overview
**JanSync Aushadh** helps patients and caregivers bridge the affordability gap between commercial retail medicine brands and government-subsidized generics under the **Pradhan Mantri Bhartiya Janaushadhi Pariyojana (PMBJP)**. Instead of fragile string matching or ungrounded AI guesses, the platform uses a deterministic canonical salt-normalization engine (`normalizedKey`) to verify exact active ingredient, strength, and dosage-form parity across **160,415+ active Indian retail brands** and **1,946 PMBJP generics**.

## Key Features
- **Deterministic Bioequivalence Engine (`normalizedKey`):** Tokenizes multi-salt combinations, resolves Indian spelling variations (`amoxycillin` → `amoxicillin`), strips pharmacopoeia/ester tags (`IP`, `BP`, `USP`, `HCl`, `Sodium`), and enforces 100% strength-locked matching.
- **Sub-100ms Indexed Prefix Autocomplete:** Backed by lowercase B-tree indexes (`brandNameLower`, `medicineNameLower`) on MongoDB Atlas with 5-tier relevance sorting.
- **Intent-Driven Single-Path UI:** Dynamically separates Brand vs. Salt queries, surfacing upfront rupee/percentage savings badges and side-by-side bioequivalence comparisons.
- **Multimodal Prescription OCR:** Extracts medicine names from handwritten or printed prescriptions using **Google Gemini Vision API** with automated multi-model failover and human-in-the-loop editable verification.
- **Clinical Trust & Consultation Slips:** Displays official PMBJP Drug Codes, WHO-GMP / NABL quality assurances, audio readouts, multilingual UI options, and print-ready Doctor Consultation Slips.
- **Geospatial Kendra Discovery:** Interactive **Leaflet.js + OpenStreetMap** locator to find nearby Jan Aushadhi Kendras by city, area, or PIN code.

## Tech Stack
- **Frontend:** React 18, Vite, Tailwind CSS, Leaflet.js / OpenStreetMap
- **Backend:** Node.js, Express 5, Mongoose ODM, JWT & Bcrypt
- **Database:** MongoDB Atlas (M0 Cloud Cluster with B-Tree Prefix Indexing)
- **AI / OCR & ETL:** Google Gemini Vision API (`@google/genai`), Python (`parsePmbiPdf.py`)

## Local Setup

### 1. Clone the repository
```bash
git clone [https://github.com/pksankeerth/jansync-aushadh.git](https://github.com/pksankeerth/jansync-aushadh.git)
cd jansync-aushadh
