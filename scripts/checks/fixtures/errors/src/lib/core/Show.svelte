<!-- @component Shows a demo value; its script raises nothing. -->
<script lang="ts">
  let { value }: { value: string } = $props();
</script>

<p>{value}</p>
