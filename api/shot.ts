// Vercel function: see server/webshot/http.ts.
import { handleShot } from '../server/webshot/http.ts'

export const GET = handleShot
export const POST = handleShot
