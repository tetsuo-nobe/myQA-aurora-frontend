/**
 * バックエンド API との通信を行うモジュール
 */

import { getIdToken } from "./auth";

// API Gateway のエンドポイント URL
// 環境変数 NEXT_PUBLIC_API_URL で設定する
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "";

/** 認証ヘッダーを生成する（認証が必要なリクエスト用） */
function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const token = getIdToken();
  if (token) {
    headers["Authorization"] = token;
  }
  return headers;
}

/** Question type */
export type Question = {
  question_id: string;
  question_text: string;
  questioner_name: string;
  question_date: string;
  category: string;
  answer_count?: number;
};

/** Answer type */
export type Answer = {
  answer_id: string;
  answer_text: string;
  answerer_name: string;
  answer_date: string;
};

/** Question detail response type (flat structure with answers) */
export type QuestionDetail = Question & {
  answers: Answer[];
};

/** 質問一覧を取得する */
export async function getQuestions(): Promise<Question[]> {
  const res = await fetch(`${API_BASE_URL}/questions`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    throw new Error("質問一覧の取得に失敗しました");
  }
  return res.json();
}

/** 質問詳細と回答一覧を取得する */
export async function getQuestion(questionId: string): Promise<QuestionDetail> {
  const res = await fetch(`${API_BASE_URL}/questions/${questionId}`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    throw new Error("質問詳細の取得に失敗しました");
  }
  const data = await res.json();
  return typeof data === "string" ? JSON.parse(data) : data;
}

/** 回答を投稿する */
export async function postAnswer(
  questionId: string,
  answerText: string,
  answererName: string
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/questions/${questionId}/answers`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({
      answer_text: answerText,
      answerer_name: answererName,
    }),
  });
  if (!res.ok) {
    throw new Error("回答の投稿に失敗しました");
  }
}

/** 質問を投稿する */
export async function postQuestion(
  questionText: string,
  questionerName: string,
  category: string
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/questions`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({
      question_text: questionText,
      questioner_name: questionerName,
      category: category,
    }),
  });
  if (!res.ok) {
    throw new Error("質問の投稿に失敗しました");
  }
}
