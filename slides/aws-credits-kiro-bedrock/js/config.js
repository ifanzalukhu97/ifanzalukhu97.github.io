/* =========================================================
   KONFIGURASI DECK — edit file ini saja, nggak perlu sentuh deck.js
   Tombol D di slide tertentu = buka URL di bawah (tekan D lagi → URL berikutnya).
   ========================================================= */
window.DECK_CONFIG = {
  /* Cek #1 — credits */
  creditsConsoleUrl: "https://console.aws.amazon.com/billing/home?#/credits",
  creditsDocsUrl: "https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/useconsolidatedbilling-credits.html",
  redeemUrl: "https://aws.amazon.com/awscredits/",
  activateUrl: "https://aws.amazon.com/startups/credits",

  /* Cek #3 — Kiro organization */
  kiroSubscribeDocsUrl: "https://kiro.dev/docs/enterprise/subscribe/",
  kiroManageDocsUrl: "https://kiro.dev/docs/enterprise/subscription-management/",
  kiroSigninUrl: "https://app.kiro.dev/signin",

  /* Artikel lengkap (QR di slide terakhir) */
  articleIdUrl: "https://dev.to/aws-builders/sudah-punya-aws-credits-kok-kiro-dan-amazon-bedrock-masih-kena-charge-tagihan-5gl0",
  articleEnUrl: "https://builder.aws.com/content/3NTZPChOe4KLpycVCipwWNBBfU0/already-have-aws-credits-so-why-am-i-still-getting-charged-for-kiro-and-amazon-bedrock",
  contactUrl: "https://www.ifanzalukhu97.com/",

  /* Chapter untuk footer chip. */
  chapters: [
    { id: "hook",    label: "HOOK" },
    { id: "credits", label: "CREDITS" },
    { id: "kiro",    label: "KIRO ORG" },
    { id: "wrap",    label: "WRAP-UP" }
  ]
};
