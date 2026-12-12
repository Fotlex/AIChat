<script setup lang="ts">
import { computed, ref } from "vue";
import { useUserStore } from "@/store/user";
import { useTariffStore } from "@/store/tariff";
import { useToast } from "@/composables/useToast";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";
import { formatAmount } from "@/utils/format";

const userStore = useUserStore();
const tariffStore = useTariffStore();
const { showToast } = useToast();

const code = ref("");
const busy = ref(false);
const state = ref<"idle" | "ok" | "error">("idle");
const note = ref("");
const gained = ref(0);

const discount = computed(
  () =>
    tariffStore.activeDiscount ??
    userStore.currentUser?.active_discount ??
    null,
);

function onInput() {
  if (state.value !== "idle") {
    state.value = "idle";
    note.value = "";
  }
}

async function submit() {
  const value = code.value.trim();
  if (!value || busy.value) return;

  busy.value = true;
  try {
    const res = await userStore.applyCode(value);
    const parts: string[] = [];
    if (res.reward > 0) parts.push(`+${formatAmount(res.reward)} кристаллов`);
    if (res.discount_percent > 0)
      parts.push(`скидка −${res.discount_percent}% на пакеты`);
    gained.value = res.reward;
    note.value = parts.length ? parts.join(" и ") : res.message;
    state.value = "ok";
    code.value = "";
    showToast(res.message || "Код применён", "success");
  } catch (e: unknown) {
    note.value =
      (e as { response?: { data?: { error?: string } } })?.response?.data
        ?.error || "Код не найден или уже использован";
    state.value = "error";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <form class="code" @submit.prevent="submit">
    <div class="eyebrow">Есть код?</div>

    <div class="box" :class="state">
      <AppIcon name="ticket" :size="18" class="box-ico" />
      <input
        v-model="code"
        type="text"
        maxlength="32"
        autocomplete="off"
        autocapitalize="characters"
        spellcheck="false"
        enterkeyhint="done"
        placeholder="На кристаллы или скидку"
        aria-label="Промокод"
        @input="onInput"
      />
      <button
        type="submit"
        class="btn btn-primary btn-sm"
        :disabled="!code.trim() || busy"
      >
        <span v-if="busy" class="spinner"></span>
        <template v-else>Применить</template>
      </button>
    </div>

    <p v-if="note" class="note" :class="state" role="status">
      <CurrencyMark v-if="state === 'ok' && gained > 0" :size="14" />
      <AppIcon v-else-if="state === 'error'" name="x-circle" :size="14" />
      <AppIcon v-else name="check" :size="14" :stroke="2.4" />
      {{ note }}
    </p>

    <div v-if="discount" class="discount">
      <AppIcon name="sparkles" :size="15" />
      <span>
        Скидка <strong>−{{ discount.discount_percent }}%</strong> по коду
        <strong>{{ discount.code }}</strong> уже в ценах пакетов
      </span>
    </div>
  </form>
</template>

<style scoped>
.code {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.box {
  height: 52px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 8px 0 14px;
  border-radius: var(--r-md);
  background: var(--c-s1);
  border: 1px dashed var(--c-line-strong);
  transition: border-color var(--t-base);
}

.box:focus-within {
  border-style: solid;
  border-color: var(--c-accent-line);
}

.box.error {
  border-style: solid;
  border-color: var(--c-danger);
}

.box.ok {
  border-style: solid;
  border-color: var(--c-success);
}

.box-ico {
  color: var(--c-text-3);
}

.box input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  outline: none;
  color: var(--c-text);
  font-weight: 700;
  letter-spacing: 0.06em;
}

.box input::placeholder {
  font-weight: 500;
  letter-spacing: 0;
}

.note {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
}

.note.ok {
  color: var(--c-success);
}

.note.error {
  color: var(--c-danger);
}

.discount {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--r-sm);
  background: var(--c-success-soft);
  color: var(--c-success);
  font-size: 12.5px;
  line-height: 1.4;
}
</style>
