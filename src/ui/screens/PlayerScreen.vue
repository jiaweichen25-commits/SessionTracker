<!--
  Il lettore di un audio, a schermata intera (spec Audio §7.4). Si apre dall'elenco «Audio» o dalla barretta, sopra qualunque schermata;
  Indietro la chiude e l'audio continua.
-->
<script setup lang="ts">
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { usePlayer } from '../player'

const layers = useLayers()
const { doc } = usePlayer()
</script>

<template>
  <section class="screen" aria-label="Lettore">
    <TopBar :title="doc?.name ?? ''" nav="back" @nav="layers.close()" />
  </section>
</template>
