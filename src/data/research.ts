export type ProjectId = 'thesis' | 'chime' | 'hyperbolic' | 'coronal';

export interface ResearchResource {
  label: string;
  href: string;
  /** Short note shown under the label, e.g. the publisher or site. */
  note: string;
  kind: 'paper' | 'report' | 'poster' | 'mission' | 'lab' | 'code';
}

export interface ResearchItem {
  id: ProjectId;
  index: string;
  /** Start and end month, 'YYYY-MM'. The bullets are sorted by end date, most recent first. */
  period: { start: string; end: string };
  group: 'publication' | 'project';
  type: string;
  title: string;
  subtitle: string;
  description: string;
  outcome: string;
  /** Set for published work: shown as a badge on the project's bullet. */
  publishedAt?: string;
  tags: string[];
  preview: string;
  previewAlt: string;
  previewWidth?: number;
  previewHeight?: number;
  /**
   * A paper shown directly in the project's window. The summary and figure are hidden,
   * unless showPreview keeps the figure (e.g. an animation) next to the links.
   */
  paper?: { src: string; title: string; label: string; showPreview?: boolean };
  /** How the project appears in the interactive scene. */
  scene: {
    craft: string;
    kicker: string;
    label: string;
    /** One-sentence description for the bullet list above the scene. */
    summary: string;
    /** Where the work was carried out. */
    where: string;
  };
  resources: ResearchResource[];
}

export const research: ResearchItem[] = [
  {
    id: 'thesis',
    index: '01',
    period: { start: '2026-02', end: '2026-09' },
    group: 'publication',
    type: 'MSc Thesis · EPFL / ETH Zürich',
    title: 'Enhancing the spatial resolution of monthly gravity solutions derived from satellite laser ranging',
    subtitle: 'Space Geodesy Lab',
    description:
      'Developed an end-to-end deep-learning pipeline to enhance low-degree satellite laser-ranging gravity solutions toward GRACE-like monthly fields. The work combined scientific preprocessing, custom sequence representations, Transformer/GRU architectures, autoregressive modelling, validation-based checkpointing, and multi-domain evaluation.',
    outcome: 'Published and presented · GSTM 2026',
    publishedAt: 'GSTM 2026',
    preview: '/research/master-thesis-preview.webp',
    previewAlt: 'Master’s thesis poster on enhancing monthly gravity solutions from satellite laser ranging, presented at GSTM 2026',
    previewWidth: 991,
    previewHeight: 1400,
    tags: ['Transformers', 'GRU', 'Generative Models', 'Scientific ML', 'Space Geodesy'],
    scene: {
      craft: 'GRACE-FO',
      kicker: 'GRACE-FO · Space geodesy',
      label: 'Monthly gravity fields from SLR',
      summary:
        'Transformer and GRU models that sharpen monthly gravity fields from satellite laser ranging toward GRACE-like resolution.',
      where: 'ETH Zürich · Space Geodesy Lab — MSc thesis, EPFL',
    },
    resources: [
      {
        label: 'Conference poster',
        href: '/research/master-thesis-preview.webp',
        note: 'GSTM 2026 · full-size image',
        kind: 'poster',
      },
      {
        label: 'Space Geodesy group',
        href: 'https://space.igp.ethz.ch/',
        note: 'ETH Zürich · space.igp.ethz.ch',
        kind: 'lab',
      },
      {
        label: 'GRACE-FO mission',
        href: 'https://www.gfz-potsdam.de/en/grace-fo',
        note: 'GFZ Potsdam · mission background',
        kind: 'mission',
      },
    ],
  },
  {
    id: 'chime',
    index: '03',
    period: { start: '2025-03', end: '2025-09' },
    group: 'publication',
    type: 'First-author paper · IEEE IGARSS 2026',
    title: 'CHIME Onboard AI for Marine-Anomaly Screening',
    subtitle: 'European Space Agency · ESTEC',
    description:
      'Research on intelligent onboard screening for the Copernicus CHIME mission. Built the CHIME-MDset proxy dataset, developed hyperspectral feature-selection workflows and compact linear-SVM models, and evaluated the approach in mission-like conditions.',
    outcome: 'Published · IEEE IGARSS 2026 · Washington, D.C.',
    publishedAt: 'IEEE IGARSS 2026',
    paper: {
      src: '/research/chime-onboard-ai-igarss-2026.pdf',
      label: 'Paper · IEEE IGARSS 2026',
      title:
        'CHIME Onboard AI for Marine-Anomaly Screening: CHIME-MDset Proxy Dataset, 14-Feature Linear SVM, and Mission-Like Validation',
    },
    preview: '/research/chime-preview.webp',
    previewAlt: 'CHIME-like satellite image beside the onboard classification mask from the paper’s CHEES simulation',
    previewWidth: 770,
    previewHeight: 425,
    tags: ['Hyperspectral EO', 'SVM', 'Feature Selection', 'Onboard AI', 'Remote Sensing'],
    scene: {
      craft: 'CHIME',
      kicker: 'CHIME · ESA onboard AI',
      label: 'Marine-anomaly screening',
      summary:
        'Compact onboard models that screen CHIME hyperspectral imagery for marine anomalies, published at IEEE IGARSS 2026.',
      where: 'ESA ESTEC · Noordwijk, The Netherlands',
    },
    resources: [
      {
        label: 'Paper (PDF)',
        href: '/research/chime-onboard-ai-igarss-2026.pdf',
        note: 'IEEE IGARSS 2026 · 4 pages',
        kind: 'paper',
      },
      {
        label: 'CHIME mission',
        href: 'https://www.esa.int/Applications/Observing_the_Earth/Copernicus/Going_hyperspectral_for_CHIME',
        note: 'ESA · mission background',
        kind: 'mission',
      },
    ],
  },
  {
    id: 'hyperbolic',
    index: '02',
    period: { start: '2025-09', end: '2026-01' },
    group: 'project',
    type: 'Research project · ECEO',
    title: 'Hyperbolic representations for airborne change detection',
    subtitle: 'Environmental Computational Science & Earth Observation',
    description:
      'Developed a deep-learning semantic-segmentation approach for airborne imagery using hyperbolic representations to encode hierarchical class structure and investigate alternatives to standard Euclidean feature spaces.',
    outcome: 'Hierarchical representation learning for Earth observation',
    tags: ['Hyperbolic Geometry', 'Semantic Segmentation', 'PyTorch', 'Earth Observation'],
    preview: '/research/hyperbolic-preview.png',
    previewAlt: 'Preview of hyperbolic remote sensing research',
    previewWidth: 1448,
    previewHeight: 1086,
    scene: {
      craft: 'Airborne survey',
      kicker: 'Airborne · Earth observation',
      label: 'Hyperbolic change detection',
      summary:
        'Semantic segmentation of airborne imagery with hyperbolic embeddings that encode the hierarchy between land-cover classes.',
      where: 'EPFL · ECEO lab',
    },
    resources: [
      {
        label: 'ECEO laboratory',
        href: 'https://www.epfl.ch/labs/eceo/',
        note: 'EPFL · epfl.ch/labs/eceo',
        kind: 'lab',
      },
    ],
  },
  {
    id: 'coronal',
    index: '04',
    period: { start: '2023-12', end: '2024-06' },
    group: 'project',
    type: 'Research project · ESA × MLO',
    title: 'Deep learning for coronal-jet identification',
    subtitle: 'Solar Physics & Space Weather',
    description:
      'Applied deep-learning-based image and video object detection to solar observations for identifying coronal jets, combining computer vision with a scientific space-weather application.',
    outcome: 'Scientific computer vision for solar observations',
    tags: ['Computer Vision', 'Object Detection', 'Video', 'Solar Physics'],
    paper: {
      src: '/research/coronal-jets-semester-project-2024.pdf',
      label: 'Report · EPFL MLO · June 2024',
      title: 'Coronal jets identification using Deep Learning as Image and Video Object Detection',
      showPreview: true,
    },
    preview: '/research/coronal-jet-detection-690.gif',
    previewAlt:
      'Animated TransVOD Lite output on SDO/AIA 304 Å images: a coronal jet erupting off the solar limb is boxed and labelled "Jet, score 0.90" (validation event 690)',
    previewWidth: 1920,
    previewHeight: 1440,
    scene: {
      craft: 'SDO',
      kicker: 'SDO · Solar physics',
      label: 'Coronal-jet identification',
      summary:
        "Image and video object detection to find coronal jets in solar observations from NASA's Solar Dynamics Observatory.",
      where: 'EPFL · MLO lab, with ESA',
    },
    resources: [
      {
        label: 'Report (PDF)',
        href: '/research/coronal-jets-semester-project-2024.pdf',
        note: 'EPFL MLO semester project · 9 pages',
        kind: 'report',
      },
      {
        label: 'Code',
        href: 'https://github.com/adrienjoliat/Jet-detection-and-localisation',
        note: 'GitHub · Faster R-CNN and TransVOD Lite',
        kind: 'code',
      },
      {
        label: 'EPFL Infoscience record',
        href: 'https://infoscience.epfl.ch/entities/publication/0930ea7d-e8f4-4dec-98a6-f8656bcc66df/studentdetails',
        note: 'EPFL Infoscience',
        kind: 'report',
      },
      {
        label: 'Solar Dynamics Observatory',
        href: 'https://sdo.gsfc.nasa.gov/',
        note: 'NASA · mission background',
        kind: 'mission',
      },
      {
        label: 'Machine Learning and Optimization lab',
        href: 'https://www.epfl.ch/labs/mlo/',
        note: 'EPFL · epfl.ch/labs/mlo',
        kind: 'lab',
      },
    ],
  },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'Feb – Sep 2026', or 'Sep 2025 – Jan 2026' when the years differ. */
export function formatPeriod({ start, end }: ResearchItem['period']) {
  const [startYear, startMonth] = start.split('-').map(Number);
  const [endYear, endMonth] = end.split('-').map(Number);
  const from = MONTHS[startMonth - 1];
  const to = `${MONTHS[endMonth - 1]} ${endYear}`;
  return startYear === endYear ? `${from} – ${to}` : `${from} ${startYear} – ${to}`;
}

/** Most recent first (by end date, then start date). */
export const researchByDate = [...research].sort(
  (a, b) => b.period.end.localeCompare(a.period.end) || b.period.start.localeCompare(a.period.start),
);
