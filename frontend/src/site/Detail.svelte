<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import type { LoadedWidget, Settings as SettingValues, Summary } from '../catalog/contracts';
  import type { Preview } from '../preview/frame';
  import { mountPreview } from '../preview/frame';
  import { interactionControls } from '../components/interaction-controls';
  import { defaults, FieldError, validateSettings } from '../customizer/settings';
  import { generate } from '../generator';
  import type { Snapshot } from '../generator';
  import { errorText } from '../components/dom';
  import { familyLabel, presentation, padded } from './catalog';
  import { libraryUrl } from './links';
  import { liquidHover } from './liquid-hover';
  import Settings from './Settings.svelte';
  import Code from './Code.svelte';
  import ModuleLoader from './ModuleLoader.svelte';
  import arrow from './assets/arrow-right.svg';

  let { widget, index, previousWidget, nextWidget, previewActive }: {
    widget: LoadedWidget;
    index: number;
    previousWidget: Summary | undefined;
    nextWidget: Summary | undefined;
    previewActive: boolean;
  } = $props();

  const definition = $derived(widget.bundle.definition);
  const native = $derived(definition.exports.some(file => file.kind === 'template'));
  const display = $derived(presentation(definition));
  const fillPreview = $derived(definition.category === 'Interactive art' || definition.category === 'Glyphs');
  let proposed = $state<SettingValues>({});
  let snapshot = $state.raw<Snapshot | null>(null);
  let failure = $state('');
  let fieldError = $state<FieldError>();
  let host: HTMLDivElement;
  let playbackHost = $state<HTMLDivElement>();
  let interactionHost = $state<HTMLDivElement>();
  let preview: Preview | undefined;
  let previewSettings: SettingValues = {};
  let previewState = $state<'loading' | 'ready' | 'failed'>('loading');
  const previewLoading = $derived(previewState === 'loading');
  let mounted = $state(false);
  let interactions: ReturnType<typeof interactionControls> | undefined;

  function startPreview(): void {
    preview?.destroy();
    previewState = 'loading';
    interactions?.unavailable('Connecting preview controls…');
    preview = mountPreview(host, widget, previewSettings, interactions, status => { previewState = status; });
  }

  function commit(values: SettingValues): void {
    proposed = values;

    try {
      const next = native ? generate(definition, widget.bundle.templates, values, widget.assets) : null;
      const settings = next?.settings ?? validateSettings(definition, values);
      snapshot = next;
      previewSettings = settings;
      preview?.update(settings);
      failure = '';
      fieldError = undefined;
    } catch (error) {
      snapshot = null;
      fieldError = error instanceof FieldError ? error : undefined;
      failure = `${errorText(error)} Output is unavailable until corrected.`;
    }
  }

  onMount(() => {
    const initial = defaults(definition);
    interactions = definition.category === 'Interactive art' ? interactionControls((key, value) => preview?.action(key, value)) : undefined;

    if (interactions) {
      playbackHost?.append(interactions.pause);
      interactionHost?.append(interactions.root);
    }

    commit(initial);
    mounted = true;

    return () => preview?.destroy();
  });

  $effect(() => {
    if (!mounted || !previewActive) return;

    // Canvas/WebGL startup must not block the page reveal. Settings and output
    // are already usable; keep the existing loader until the preview is ready.
    untrack(() => {
      if (!preview) startPreview();
    });
  });
</script>

<article class="widget-detail">
  <div class="detail-slab">
    <header class="detail-heading grain">
      <div><p class="breadcrumb">Library / {familyLabel(definition.category)} / {padded(index + 1)}</p><h1>{display.title}</h1></div>
      <nav class="detail-navigation" aria-label="Widget navigation">
        <a class="detail-folder detail-back" href={libraryUrl(definition.category)} aria-label={`Back to ${familyLabel(definition.category)}`} use:liquidHover><img src={arrow} alt="" width="16" height="16" /><span class="detail-back-label">Back to {familyLabel(definition.category)}</span></a>
        <div class="detail-neighbors">
          {#each [{ label: 'Previous', widget: previousWidget, rel: 'prev' }, { label: 'Next', widget: nextWidget, rel: 'next' }] as sibling (sibling.rel)}
            {#if sibling.widget}
              <a class="detail-folder detail-sibling" class:previous={sibling.rel === 'prev'} href={`?widget=${sibling.widget.id}`} rel={sibling.rel} aria-label={`${sibling.label} widget: ${presentation(sibling.widget).title}`} title={presentation(sibling.widget).title} use:liquidHover>
                <img src={arrow} alt="" width="16" height="16" /><span class="detail-sibling-label">{sibling.label}</span>
              </a>
            {:else}
              <button class="detail-folder detail-sibling" class:previous={sibling.rel === 'prev'} type="button" disabled aria-label={`${sibling.label} widget`}>
                <img src={arrow} alt="" width="16" height="16" /><span class="detail-sibling-label">{sibling.label}</span>
              </button>
            {/if}
          {/each}
        </div>
      </nav>
    </header>
    <div class="detail-workbench" class:art-workbench={definition.category === 'Interactive art'} class:fill-workbench={fillPreview} class:slider-workbench={definition.category === 'Sliders'} class:preview-only={!definition.settings.length && definition.category !== 'Interactive art'}>
      <section class="preview-stage" aria-label="Live widget preview">
        <header><span>Live preview</span><small>Browser demo</small></header>
        <div class="preview-viewport" class:loading={previewLoading} style:background-color={definition.id === 'interactive-art-sea-turtle' ? proposed.background === 'White' ? '#fff' : '#fefbf4' : undefined}>
          <div class="preview-host" aria-busy={previewLoading} bind:this={host}>
            {#if previewState === 'failed'}
              <img src={new URL(definition.thumbnail, widget.base).href} alt={definition.title} />
              <div class="preview-error">
                <p role="status">{native ? 'Preview unavailable. You can still customize and download the QML.' : 'Preview unavailable.'}</p>
                <button class="button" type="button" onclick={startPreview}>Retry preview</button>
              </div>
            {/if}
          </div>
          {#if previewLoading}
            <div class="preview-loading" role="status"><ModuleLoader /><span class="sr-only">Loading live preview…</span></div>
          {/if}
        </div>
      </section>
      {#if definition.settings.length || definition.category === 'Interactive art'}
        <section class="customize-panel" aria-label="Customize widget">
          <header><h2>Customize</h2><button class="reset" onclick={() => commit(defaults(definition))}>Reset</button></header>
          {#if definition.category === 'Interactive art'}<div class="art-playback" bind:this={playbackHost}></div>{/if}
          <div class="customize-content">
            {#if definition.category === 'Interactive art'}<div class="art-interactions" bind:this={interactionHost}></div>{/if}
            <Settings {definition} values={proposed} error={fieldError} change={(key, value) => commit({ ...proposed, [key]: value })} />
            {#if failure}<p class="generation-error" role="alert">{failure}</p>{/if}
          </div>
        </section>
      {/if}
    </div>
  </div>
  {#if native}
    <div class="detail-output"><Code {snapshot} /></div>
  {:else}
    <p class="draft-notice">This design is available as a browser preview. Native QML export is not available yet.</p>
  {/if}
</article>
