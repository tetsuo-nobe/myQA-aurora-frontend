"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { exchangeCodeForTokens } from "@/lib/auth";

/**
 * Cognito Managed Login Page からのコールバックを処理するページ
 * 認可コードを受け取り、トークンに交換してトップページにリダイレクトする
 */
export default function CallbackPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState("");

  useEffect(() => {
    const code = searchParams.get("code");
    const errorParam = searchParams.get("error");

    if (errorParam) {
      setError(`認証エラー: ${errorParam}`);
      return;
    }

    if (!code) {
      setError("認可コードが見つかりません");
      return;
    }

    // 認可コードをトークンに交換
    exchangeCodeForTokens(code)
      .then(() => {
        router.push("/");
      })
      .catch((e) => {
        setError(e.message);
      });
  }, [searchParams, router]);

  if (error) {
    return (
      <>
        <h1>認証エラー</h1>
        <p className="error">{error}</p>
        <div className="button-group">
          <button onClick={() => router.push("/")}>トップに戻る</button>
        </div>
      </>
    );
  }

  return <p>認証処理中...</p>;
}
