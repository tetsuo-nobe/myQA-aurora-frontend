# myQA-aurora-frontend

Next.js で構築された Q&A アプリケーションのフロントエンドです。
Amazon Cognito Managed Login Page による認証機能を備え、バックエンド API と連携して質問・回答の投稿と閲覧を提供します。

## 技術スタック

- **Next.js 16** (App Router)
- **React 19**
- **TypeScript 5**
- **Amazon Cognito** (OAuth 2.0 認可コードフロー / PKCE)

外部の認証ライブラリ（Amplify 等）は使用せず、OAuth 2.0 フローを直接実装しています。

## 前提条件

- Node.js 18 以上がインストール済みであること
- `myQA-aurora-backend` がデプロイ済みであること（API Gateway、Cognito User Pool が稼働していること）

## ディレクトリ構成

```
myQA-aurora-frontend/
├── src/
│   ├── app/
│   │   ├── layout.tsx              # ルートレイアウト
│   │   ├── page.tsx                # トップページ（質問一覧・投稿）
│   │   ├── callback/
│   │   │   └── page.tsx            # Cognito コールバック処理
│   │   └── questions/
│   │       └── [question_id]/
│   │           └── page.tsx        # 質問詳細・回答投稿
│   └── lib/
│       ├── api.ts                  # バックエンド API 通信
│       └── auth.ts                 # Cognito 認証（PKCE フロー）
├── public/
├── .env.local.example              # 環境変数テンプレート
├── next.config.ts
├── package.json
└── tsconfig.json
```

## セットアップ

### 1. 依存パッケージのインストール

```bash
npm install
```

### 2. 環境変数の設定

`.env.local.example` をコピーして `.env.local` を作成し、バックエンドのデプロイ出力値を設定します。

```bash
copy .env.local.example .env.local
```

`.env.local` の内容:

```
NEXT_PUBLIC_API_URL=https://xxxxxxxxxx.execute-api.ap-northeast-1.amazonaws.com/prod
NEXT_PUBLIC_COGNITO_DOMAIN=https://<CognitoDomainPrefix>.auth.ap-northeast-1.amazoncognito.com
NEXT_PUBLIC_COGNITO_CLIENT_ID=<UserPoolAppClientId>
NEXT_PUBLIC_REDIRECT_URI=http://localhost:3000/callback
NEXT_PUBLIC_LOGOUT_URI=http://localhost:3000
```

| 環境変数 | 説明 | 取得元 |
|----------|------|--------|
| NEXT_PUBLIC_API_URL | API Gateway エンドポイント URL | バックエンド Outputs の `ApiUrl` |
| NEXT_PUBLIC_COGNITO_DOMAIN | Cognito Managed Login Page の URL | バックエンド Outputs の `CognitoDomain` |
| NEXT_PUBLIC_COGNITO_CLIENT_ID | Cognito アプリクライアント ID | バックエンド Outputs の `UserPoolAppClientId` |
| NEXT_PUBLIC_REDIRECT_URI | 認証後のコールバック URL | フロントエンドの URL + `/callback` |
| NEXT_PUBLIC_LOGOUT_URI | ログアウト後のリダイレクト先 | フロントエンドの URL |

### 3. 開発サーバーの起動

```bash
npm run dev
```

http://localhost:3000 でアクセスできます。

## 認証の仕組み

Cognito Managed Login Page を使った OAuth 2.0 認可コードフロー (PKCE) で認証を行います。

```
1. ユーザーが「ログイン」ボタンをクリック
2. Cognito Managed Login Page にリダイレクト（code_challenge 付き）
3. ユーザーがメール/パスワードで認証
4. /callback に認可コード付きでリダイレクト
5. 認可コードを Cognito トークンエンドポイントで ID トークンに交換
6. トークンを localStorage に保存
7. 以降の API リクエストに ID トークンを Authorization ヘッダーとして付与
```

### 認証状態による UI の制御

- **未ログイン時**: 質問一覧の閲覧不可、投稿フォーム非表示、「ログイン」ボタン表示
- **ログイン時**: 質問一覧の閲覧、質問・回答の投稿が可能、メールアドレスと「ログアウト」ボタン表示

## スクリプト

| コマンド | 説明 |
|---------|------|
| `npm run dev` | 開発サーバー起動（ホットリロード付き） |
| `npm run build` | 本番ビルド |
| `npm start` | 本番ビルド済みアプリの起動 |

## バックエンドとの関係

このフロントエンドは `myQA-aurora-backend` と組み合わせて動作します。

- API Gateway の全エンドポイントで Cognito 認証が必須
- フロントエンドが取得した ID トークンを API リクエストに付与
- API Gateway の Cognito Authorizer がトークンを検証

バックエンドのデプロイ・テーブル作成・ユーザー作成の手順は `myQA-aurora-backend/README.md` を参照してください。

## 注意事項

- `.env.local` はリポジトリにコミットしないでください（機密情報を含みます）
- トークンは localStorage に保存されるため、XSS 対策に注意してください
- 本番環境では `NEXT_PUBLIC_REDIRECT_URI` と `NEXT_PUBLIC_LOGOUT_URI` を本番 URL に変更し、バックエンドの `FrontendUrl` パラメータも合わせて更新してください
