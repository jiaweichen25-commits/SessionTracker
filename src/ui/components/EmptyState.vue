<!--
  Lo stato vuoto di una lista: un'icona, un titolo e una frase che spiega cosa fare.
  Lo usano le schermate Giornata, Più avanti, Note, Archivio e Cestino.
-->
<script setup lang="ts">
/** `icon`: il nome di un'icona Material Symbols; `title`: il titolo; `text`: la frase sotto. */
defineProps<{ icon: string; title: string; text: string }>()
</script>

<template>
  <div class="empty">
    <span class="ms" aria-hidden="true">{{ icon }}</span>
    <h2>{{ title }}</h2>
    <p>{{ text }}</p>
  </div>
</template>
