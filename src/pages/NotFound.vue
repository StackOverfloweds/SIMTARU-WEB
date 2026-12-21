
<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()

const goHome = () => {
  router.push({ name: 'public.home' })
}

const goBack = () => {
  if (window.history.length > 1) {
    router.back()
  } else {
    goHome()
  }
}
</script>

<template>
  <main class="not-found">
    <div class="not-found__content">
      <div class="not-found__brand">
        <div class="not-found__logo">
          <svg
            viewBox="0 0 40 40"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M20 3L35 11.5V28.5L20 37L5 28.5V11.5L20 3Z"
              stroke="currentColor"
              stroke-width="2"
            />
            <path
              d="M12 15L20 10L28 15V25L20 30L12 25V15Z"
              stroke="currentColor"
              stroke-width="2"
            />
            <path
              d="M20 10V30M12 15L28 25M28 15L12 25"
              stroke="currentColor"
              stroke-width="1.5"
            />
          </svg>
        </div>
        <span>SIMTARU</span>
      </div>

      <div class="not-found__illustration">
        <span class="not-found__number">4</span>
        <div class="not-found__center">
          <div class="not-found__map-icon">
            <svg
              viewBox="0 0 100 100"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M12 25L36 13L64 25L88 13V75L64 87L36 75L12 87V25Z"
                stroke="currentColor"
                stroke-width="4"
                stroke-linejoin="round"
              />
              <path
                d="M36 13V75M64 25V87"
                stroke="currentColor"
                stroke-width="4"
              />
              <path
                d="M43 43C43 37.5 47.5 33 53 33C58.5 33 63 37.5 63 43C63 53 53 64 53 64C53 64 43 53 43 43Z"
                fill="currentColor"
              />
              <circle cx="53" cy="43" r="4" fill="white" />
            </svg>
          </div>
        </div>
        <span class="not-found__number">4</span>
      </div>

      <div class="not-found__message">
        <span class="not-found__eyebrow">404 — HALAMAN TIDAK DITEMUKAN</span>

        <h1>Sepertinya Anda Tersesat</h1>

        <p>
          Halaman yang Anda cari tidak ditemukan atau mungkin telah dipindahkan.
          Mari kembali ke halaman utama SIMTARU.
        </p>
      </div>

      <div class="not-found__actions">
        <button class="not-found__button not-found__button--primary" @click="goHome">
          <span>←</span>
          Kembali ke Beranda
        </button>

        <button class="not-found__button not-found__button--secondary" @click="goBack">
          Kembali ke Halaman Sebelumnya
        </button>
      </div>

      <div class="not-found__footer">
        <span>Sistem Informasi Tata Ruang</span>
        <span class="not-found__dot"></span>
        <span>Kabupaten Kutai Barat</span>
      </div>
    </div>
  </main>
</template>

<style scoped>
.not-found {
  min-height: 75vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 64px 24px;
  background: var(--color-background, #f8fafc);
  color: var(--color-text, #1e293b);
}

.not-found__content {
  width: 100%;
  max-width: 680px;
  text-align: center;
}

.not-found__brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--color-primary, #2563eb);
  font-size: 18px;
  font-weight: 800;
  letter-spacing: 2px;
}

.not-found__logo {
  width: 36px;
  height: 36px;
}

.not-found__logo svg {
  width: 100%;
  height: 100%;
}

.not-found__illustration {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin: 52px 0 34px;
  color: var(--color-primary, #2563eb);
}

.not-found__number {
  font-size: clamp(100px, 20vw, 170px);
  font-weight: 900;
  line-height: 1;
  letter-spacing: -12px;
  opacity: 0.85;
}

.not-found__center {
  width: clamp(100px, 16vw, 140px);
  height: clamp(100px, 16vw, 140px);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 32px;
  background: color-mix(in srgb, var(--color-primary, #2563eb) 10%, transparent);
  transform: rotate(-8deg);
}

.not-found__map-icon {
  width: 75%;
  transform: rotate(8deg);
}

.not-found__map-icon svg {
  width: 100%;
}

.not-found__eyebrow {
  color: var(--color-primary, #2563eb);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 2px;
}

.not-found__message h1 {
  margin: 14px 0;
  font-size: clamp(26px, 5vw, 38px);
  font-weight: 800;
  letter-spacing: -1px;
}

.not-found__message p {
  max-width: 490px;
  margin: 0 auto;
  color: var(--color-text-muted, #64748b);
  font-size: 15px;
  line-height: 1.8;
}

.not-found__actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 30px;
}

.not-found__button {
  min-height: 46px;
  padding: 0 20px;
  border: 1px solid transparent;
  border-radius: 10px;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: 0.2s ease;
}

.not-found__button--primary {
  color: white;
  background: var(--color-primary, #2563eb);
}

.not-found__button--primary:hover {
  filter: brightness(0.92);
  transform: translateY(-2px);
}

.not-found__button--secondary {
  color: var(--color-text, #1e293b);
  border-color: var(--color-border, #e2e8f0);
  background: transparent;
}

.not-found__button--secondary:hover {
  background: color-mix(in srgb, var(--color-primary, #2563eb) 6%, transparent);
}

.not-found__footer {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 58px;
  color: var(--color-text-muted, #94a3b8);
  font-size: 11px;
}

.not-found__dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: currentColor;
}

@media (max-width: 480px) {
  .not-found {
    min-height: 65vh;
    padding: 48px 18px;
  }

  .not-found__illustration {
    gap: 4px;
    margin: 42px 0 28px;
  }

  .not-found__number {
    letter-spacing: -8px;
  }

  .not-found__actions {
    flex-direction: column;
  }

  .not-found__button {
    width: 100%;
  }
}
</style>
