/**
 * Cognito Managed Login Page を使った認証モジュール
 * OAuth 2.0 認可コードフロー (PKCE) を実装
 */

// 環境変数から Cognito の設定を取得
const COGNITO_DOMAIN = process.env.NEXT_PUBLIC_COGNITO_DOMAIN || "";
const CLIENT_ID = process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID || "";
const REDIRECT_URI = process.env.NEXT_PUBLIC_REDIRECT_URI || "http://localhost:3000/callback";
const LOGOUT_URI = process.env.NEXT_PUBLIC_LOGOUT_URI || "http://localhost:3000";

/** トークンレスポンスの型 */
type TokenResponse = {
  id_token: string;
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
};

/** ユーザー情報の型（IDトークンのペイロード） */
export type UserInfo = {
  sub: string;
  email: string;
  email_verified: boolean;
};

// ============================================================
// PKCE ヘルパー関数
// ============================================================

/** ランダムな文字列を生成する（code_verifier 用） */
function generateRandomString(length: number): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => chars[byte % chars.length]).join("");
}

/** SHA-256 ハッシュを計算する */
async function sha256(plain: string): Promise<ArrayBuffer> {
  const encoder = new TextEncoder();
  const data = encoder.encode(plain);
  return crypto.subtle.digest("SHA-256", data);
}

/** ArrayBuffer を Base64URL エンコードする */
function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** code_challenge を生成する */
async function generateCodeChallenge(verifier: string): Promise<string> {
  const hash = await sha256(verifier);
  return base64UrlEncode(hash);
}

// ============================================================
// 認証フロー
// ============================================================

/** Cognito Managed Login Page にリダイレクトする */
export async function login(): Promise<void> {
  const codeVerifier = generateRandomString(64);
  const codeChallenge = await generateCodeChallenge(codeVerifier);

  // code_verifier をセッションストレージに保存（コールバック時に使用）
  sessionStorage.setItem("pkce_code_verifier", codeVerifier);

  const params = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    scope: "openid email profile",
    code_challenge_method: "S256",
    code_challenge: codeChallenge,
  });

  window.location.href = `${COGNITO_DOMAIN}/oauth2/authorize?${params.toString()}`;
}

/** 認可コードをトークンに交換する */
export async function exchangeCodeForTokens(code: string): Promise<TokenResponse> {
  const codeVerifier = sessionStorage.getItem("pkce_code_verifier");
  if (!codeVerifier) {
    throw new Error("PKCE code_verifier が見つかりません");
  }

  const params = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: CLIENT_ID,
    code: code,
    redirect_uri: REDIRECT_URI,
    code_verifier: codeVerifier,
  });

  const res = await fetch(`${COGNITO_DOMAIN}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`トークン交換に失敗しました: ${errorText}`);
  }

  const tokens: TokenResponse = await res.json();

  // トークンをローカルストレージに保存
  localStorage.setItem("id_token", tokens.id_token);
  localStorage.setItem("access_token", tokens.access_token);
  if (tokens.refresh_token) {
    localStorage.setItem("refresh_token", tokens.refresh_token);
  }

  // 有効期限を保存
  const expiresAt = Date.now() + tokens.expires_in * 1000;
  localStorage.setItem("token_expires_at", expiresAt.toString());

  // code_verifier を削除
  sessionStorage.removeItem("pkce_code_verifier");

  return tokens;
}

/** ログアウトする */
export function logout(): void {
  // ローカルストレージからトークンを削除
  localStorage.removeItem("id_token");
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("token_expires_at");

  // Cognito のログアウトエンドポイントにリダイレクト
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    logout_uri: LOGOUT_URI,
  });

  window.location.href = `${COGNITO_DOMAIN}/logout?${params.toString()}`;
}

/** 現在のアクセストークンを取得する（期限切れの場合は null） */
export function getAccessToken(): string | null {
  const token = localStorage.getItem("access_token");
  const expiresAt = localStorage.getItem("token_expires_at");

  if (!token || !expiresAt) {
    return null;
  }

  // トークンが期限切れかチェック
  if (Date.now() >= parseInt(expiresAt, 10)) {
    return null;
  }

  return token;
}

/** 現在の ID トークンを取得する */
export function getIdToken(): string | null {
  const token = localStorage.getItem("id_token");
  const expiresAt = localStorage.getItem("token_expires_at");

  if (!token || !expiresAt) {
    return null;
  }

  if (Date.now() >= parseInt(expiresAt, 10)) {
    return null;
  }

  return token;
}

/** ログイン済みかどうかを判定する */
export function isAuthenticated(): boolean {
  return getIdToken() !== null;
}

/** ID トークンからユーザー情報をデコードする */
export function getUserInfo(): UserInfo | null {
  const token = getIdToken();
  if (!token) return null;

  try {
    // JWT のペイロード部分をデコード
    const payload = token.split(".")[1];
    const decoded = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return {
      sub: decoded.sub,
      email: decoded.email,
      email_verified: decoded.email_verified,
    };
  } catch {
    return null;
  }
}
