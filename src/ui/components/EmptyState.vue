<!--
  Lo stato vuoto di una lista: un'icona, un titolo e una frase che spiega cosa fare.
  Lo usano le schermate Giornata, Più avanti, Note, Archivio e Cestino.
-->
<script setup lang="ts">
/** `icon`: il nome di un'icona Material Symbols; `title`: il titolo; `text`: la frase sotto. Lo slot `icon`, se c'è, prende il posto dell'icona (es. LaterIcon). */
defineProps<{ icon: string; title: string; text: string }>()
</script>

<template>
  <div class="empty">
    <slot name="icon"><span class="ms" aria-hidden="true">{{ icon }}</span></slot>
    <h2>{{ title }}</h2>
    <p>{{ text }}</p>
  </div>
</template>
