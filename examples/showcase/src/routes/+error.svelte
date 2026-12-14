<!-- @component The error page, a 404 above all: the site theme's error view, linking the theme's sheets, then the site's. -->
<script lang="ts">
  import ErrorPage from '@glw907/cairn-cms/themes/waymark/Error.svelte';
  import themeCss from '#theme/theme.css?url';
  import siteCss from '#theme/site.css?url';
  import themeOptionsCss from '#site/theme-options.css?url';
  import overridesCss from '#site/overrides.css?url';
</script>

<ErrorPage sheets={[themeCss, siteCss, themeOptionsCss, overridesCss]} />
