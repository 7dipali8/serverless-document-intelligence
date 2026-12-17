# DocIntel Cloud — Frontend

React 19 + Vite 8 frontend for the **Serverless Document Intelligence Platform** (`ap-south-1`).

## Local Development (Windows + EC2 Backend)

FastAPI runs on your EC2 instance, while this Vite app runs locally on Windows (`http://127.0.0.1:5173`).

1. **Open an SSH tunnel to your EC2 instance** (in a separate terminal):
   ```powershell
   ssh -i <path-to-key.pem> -N -L 8000:127.0.0.1:8000 <ec2-user>@<ec2-host>
   ```
   Or copy `.env.example` to `.env.local` and set `VITE_API_PROXY_TARGET` to your HTTPS reverse-proxy endpoint.

2. **Install dependencies and start Vite**:
   ```powershell
   npm install
   npm run dev
   ```

3. **Lint & Production Build**:
   ```powershell
   npm run lint
   npm run build
   ```

## Security & Platform Notes
- Credentials are kept in memory only (never `localStorage` or `sessionStorage`).
- Direct browser-to-S3 presigned `PUT` uploads require CORS rules on the S3 bucket allowing `PUT` from the frontend origin.
- `GET /api/documents` returns up to 50 records and may return HTTP `503` if the EC2 IAM role lacks `dynamodb:Query`.
