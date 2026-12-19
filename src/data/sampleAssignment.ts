import type { ParsedAssignmentPayload } from '../types';
import { addDaysIso, getTodayIso } from '../utils/dates';

export function buildSampleAssignment(): {
  assignment: ParsedAssignmentPayload;
  sampleMembers: Array<{ name: string; role: string; email: string; color: string; taskIndices: number[] }>;
} {
  const today = getTodayIso();
  const finalDeadline = addDaysIso(today, 18);

  return {
    assignment: {
      title: 'Urban Microclimate Sensor Study',
      courseCode: 'ENV 314 · Group Capstone',
      overviewSummary:
        'Your team will pick two contrasting neighborhood blocks (shaded park vs. dense asphalt corridor), measure temperature and humidity trends over 5 days, and present data-backed cooling recommendations in a 2,500-word report plus a 10-minute slide deck.',
      sourceFileName: 'ENV314_Capstone_Brief_Sample.pdf',
      finalDeadline,
      keyDeadlines: [
        {
          id: 'dl-1',
          label: 'Site Selection & Protocol Sign-Off',
          date: addDaysIso(today, 2),
          type: 'checkpoint',
          description: 'Confirm your two sensor locations and safety plan with the lab tutor.',
        },
        {
          id: 'dl-2',
          label: 'Field Data Collection Complete',
          date: addDaysIso(today, 8),
          type: 'checkpoint',
          description: 'Export clean CSV logs covering at least 5 consecutive days.',
        },
        {
          id: 'dl-3',
          label: 'Full Report First Draft',
          date: addDaysIso(today, 13),
          type: 'draft',
          description: 'Internal team freeze for peer proofreading and citation check.',
        },
        {
          id: 'dl-4',
          label: 'Group Presentation Deck',
          date: addDaysIso(today, 16),
          type: 'presentation',
          description: 'Rehearse 10-minute briefing with 2 minutes reserved per member.',
        },
        {
          id: 'dl-5',
          label: 'Final PDF Report Submission',
          date: finalDeadline,
          type: 'submission',
          description: 'Upload single combined PDF with raw data appendix before 23:59.',
        },
      ],
      requirements: [
        {
          id: 'req-1',
          title: 'Two contrasting urban sites',
          originalText:
            'Select two micro-sites exhibiting distinct impervious surface ratios and canopy coverage within a 1.5 km radius.',
          plainExplanation:
            'Pick two spots near each other that look totally different: one leafy/shaded (like a park or tree-lined street) and one sunny/paved (like a parking lot or concrete plaza).',
          actionTip: 'Take a timestamped photo and satellite map screenshot of both spots on Day 1.',
          checked: true,
        },
        {
          id: 'req-2',
          title: 'Minimum 5-day synchronized logging',
          originalText:
            'Record ambient dry-bulb temperature and relative humidity at 15-minute intervals for no fewer than 120 continuous hours.',
          plainExplanation:
            'Keep both sensors running at the exact same times for 5 full days straight, recording one reading every 15 minutes.',
          actionTip: 'Set a daily phone check to make sure neither battery drained or shifted position.',
          checked: false,
        },
        {
          id: 'req-3',
          title: 'Statistical comparison & visualizations',
          originalText:
            'Apply appropriate descriptive and inferential statistical measures supported by publication-grade charts.',
          plainExplanation:
            'Show average, peak, and spread of temperatures at each spot, plus run one clear test (like a paired t-test) to prove the difference is real, backed by clean labeled charts.',
          actionTip: 'Include units (°C, %), legend, and clear takeaway captions directly below each chart.',
          checked: false,
        },
        {
          id: 'req-4',
          title: 'Actionable urban cooling recommendations',
          originalText:
            'Formulate three evidence-based spatial mitigation interventions referencing peer-reviewed literature.',
          plainExplanation:
            'Suggest 3 practical fixes (like shade trees, cool pavement, or misting awnings) tied directly to your numbers and backed by real academic articles.',
          actionTip: 'Tie each recommendation to a specific chart or hour range where heat peaked.',
          checked: false,
        },
        {
          id: 'req-5',
          title: '2,500-word report with APA 7 references',
          originalText:
            'Submit a formatted manuscript of 2,500 words (±10%), excluding tables and appendices, adhering strictly to APA 7th edition.',
          plainExplanation:
            'Keep your main writing between 2,250 and 2,750 words (appendix raw data does not count) and format every citation consistently in APA 7 style.',
          actionTip: 'Verify word count on the exported PDF before uploading.',
          checked: false,
        },
      ],
      rubrics: [
        {
          id: 'rub-1',
          criterion: 'Methodology & Sensor Accuracy',
          weightPercent: 25,
          originalDescription:
            'Rigorous site justification, calibrated instrument deployment, temporal synchronization, and transparent limitation logging.',
          plainExplanation:
            'Graders check whether your measurements can be trusted: did you explain why you picked those two spots, keep sensors away from direct vents/metal, and log any missing data honestly?',
          fullMarksGuide:
            'Include a clear placement diagram, calibration check before deployment, exact sensor height, and a short table explaining any weather anomalies.',
          commonPitfall: 'Forgetting to calibrate both sensors side-by-side before placing them outdoors.',
        },
        {
          id: 'rub-2',
          criterion: 'Data Analysis & Visual Clarity',
          weightPercent: 30,
          originalDescription:
            'Depth of quantitative synthesis, accuracy of statistical testing, and clarity of visual storytelling.',
          plainExplanation:
            'This is the biggest chunk of your grade. Do not just dump raw charts—show the exact peak temperature gap, explain what caused it, and keep graphs effortless to read.',
          fullMarksGuide:
            'Overlay both sites on one shared time-series axis, annotate peak afternoon heat delta, report p-values correctly, and pair every figure with a 1-sentence insight.',
          commonPitfall: 'Using different Y-axis scales on two side-by-side charts, making visual comparison misleading.',
        },
        {
          id: 'rub-3',
          criterion: 'Recommendations & Literature Link',
          weightPercent: 25,
          originalDescription:
            'Feasibility, specificity, and scholarly grounding of proposed urban heat mitigation strategies.',
          plainExplanation:
            'Avoid generic advice like "plant more trees." Name exact interventions, point to your own collected data, and cite credible peer-reviewed studies showing expected impact.',
          fullMarksGuide:
            'Link each of the 3 interventions to a specific site location, estimated temperature reduction range from literature, and one realistic implementation trade-off.',
          commonPitfall: 'Suggesting recommendations that have no connection to the data you actually measured.',
        },
        {
          id: 'rub-4',
          criterion: 'Writing Structure & Presentation',
          weightPercent: 20,
          originalDescription:
            'Cohesive editorial flow, APA 7 fidelity, clean visual layout, and balanced group presentation delivery.',
          plainExplanation:
            'Does it read like one unified team wrote it instead of four copy-pasted styles? Plus clean citations, smooth slide transitions, and finishing on time.',
          fullMarksGuide:
            'Use consistent chart colors and fonts across the whole report and deck, assign one editor for final voice polish, and rehearse speaker handoffs.',
          commonPitfall: 'Submitting mismatched formatting and broken APA citations in the final hour.',
        },
      ],
      tasks: [
        {
          title: 'Select and document the two field sites',
          phase: 'Planning',
          description: 'Walk both locations, record GPS coordinates, impervious surface estimates, and take site photos.',
          plainExplanation: 'Pick your shaded park spot and sunny asphalt spot, snap reference photos, and send them to the tutor.',
          rubricCriterion: 'Methodology & Sensor Accuracy',
          deliverable: '1-page site map & photo sheet',
          priority: 'high',
          estimatedHours: 3,
          startDate: today,
          dueDate: addDaysIso(today, 2),
          order: 0,
        },
        {
          title: 'Calibrate sensors side-by-side',
          phase: 'Planning',
          description: 'Run both loggers indoors together for 4 hours to quantify baseline offset before deployment.',
          plainExplanation: 'Make sure both sensors read the same temperature in the same room before splitting them up.',
          rubricCriterion: 'Methodology & Sensor Accuracy',
          deliverable: 'Baseline offset note (CSV + summary)',
          priority: 'high',
          estimatedHours: 2,
          startDate: addDaysIso(today, 1),
          dueDate: addDaysIso(today, 3),
          order: 1,
        },
        {
          title: 'Deploy loggers & run 5-day monitoring',
          phase: 'Fieldwork',
          description: 'Mount shaded radiation shields at 1.5m height and verify logging continuity each evening.',
          plainExplanation: 'Set up the two sensors securely and check once a day that batteries and memory stay healthy.',
          rubricCriterion: 'Methodology & Sensor Accuracy',
          deliverable: '120-hour raw CSV dataset',
          priority: 'high',
          estimatedHours: 5,
          startDate: addDaysIso(today, 3),
          dueDate: addDaysIso(today, 8),
          order: 2,
        },
        {
          title: 'Gather 8+ peer-reviewed cooling studies',
          phase: 'Research',
          description: 'Compile relevant urban heat island and canopy cooling literature formatted in APA 7.',
          plainExplanation: 'Find strong academic papers that back up your cooling fixes and save full citation info immediately.',
          rubricCriterion: 'Recommendations & Literature Link',
          deliverable: 'Shared bibliography table',
          priority: 'medium',
          estimatedHours: 4,
          startDate: addDaysIso(today, 2),
          dueDate: addDaysIso(today, 7),
          order: 3,
        },
        {
          title: 'Clean dataset & run statistical comparison',
          phase: 'Analysis',
          description: 'Remove setup outliers, align timestamps, calculate descriptive stats, and run paired t-test.',
          plainExplanation: 'Tidy the spreadsheets so timestamps line up, then calculate averages, peaks, and whether the gap is statistically real.',
          rubricCriterion: 'Data Analysis & Visual Clarity',
          deliverable: 'Cleaned workbook & stats summary',
          priority: 'high',
          estimatedHours: 4.5,
          startDate: addDaysIso(today, 8),
          dueDate: addDaysIso(today, 10),
          order: 4,
        },
        {
          title: 'Build comparison charts & site diagrams',
          phase: 'Analysis',
          description: 'Design unified time-series, diurnal profile, and peak heat delta figures with matched axes.',
          plainExplanation: 'Create clean, easy-to-scan charts using the exact same color scheme so both sites are effortless to compare.',
          rubricCriterion: 'Data Analysis & Visual Clarity',
          deliverable: '4 publication-ready SVG/PNG charts',
          priority: 'high',
          estimatedHours: 4,
          startDate: addDaysIso(today, 9),
          dueDate: addDaysIso(today, 12),
          order: 5,
        },
        {
          title: 'Draft Methodology & Results sections',
          phase: 'Writing',
          description: 'Write clear narrative walking through site setup, limitations, and statistical findings.',
          plainExplanation: 'Explain what you measured, how you kept it fair, and what the main temperature differences turned out to be.',
          rubricCriterion: 'Data Analysis & Visual Clarity',
          deliverable: 'Draft sections (~1,300 words)',
          priority: 'medium',
          estimatedHours: 4,
          startDate: addDaysIso(today, 10),
          dueDate: addDaysIso(today, 13),
          order: 6,
        },
        {
          title: 'Draft 3 Cooling Recommendations & Discussion',
          phase: 'Writing',
          description: 'Connect measured afternoon heat spikes to specific literature-backed mitigation designs.',
          plainExplanation: 'Recommend three realistic heat-reduction ideas backed by your own numbers and cited studies.',
          rubricCriterion: 'Recommendations & Literature Link',
          deliverable: 'Draft sections (~1,200 words)',
          priority: 'high',
          estimatedHours: 4,
          startDate: addDaysIso(today, 11),
          dueDate: addDaysIso(today, 13),
          order: 7,
        },
        {
          title: 'Design & rehearse 10-minute slide deck',
          phase: 'Review',
          description: 'Build concise visual slides with balanced speaking parts and run one timed rehearsal.',
          plainExplanation: 'Make clean slides focused on charts—not walls of text—and practice once together with a timer.',
          rubricCriterion: 'Writing Structure & Presentation',
          deliverable: 'Finalized presentation slides',
          priority: 'medium',
          estimatedHours: 3.5,
          startDate: addDaysIso(today, 13),
          dueDate: addDaysIso(today, 16),
          order: 8,
        },
        {
          title: 'Unified edit, APA 7 audit & final PDF export',
          phase: 'Submission',
          description: 'Unify writing voice, check word count, attach raw data appendix, and upload final PDF.',
          plainExplanation: 'Do one final read-through for flow, check every citation and chart label, export a single clean PDF, and submit early.',
          rubricCriterion: 'Writing Structure & Presentation',
          deliverable: 'Final submitted PDF package',
          priority: 'high',
          estimatedHours: 3,
          startDate: addDaysIso(today, 15),
          dueDate: finalDeadline,
          order: 9,
        },
      ],
    },
    sampleMembers: [
      { name: 'Maya Lin', role: 'Field Lead', email: 'maya.lin@university.edu', color: '#3730A3', taskIndices: [0, 2, 6] },
      { name: 'Daniel Okafor', role: 'Data Analyst', email: 'd.okafor@university.edu', color: '#0F766E', taskIndices: [1, 4, 5] },
      { name: 'Chloe Park', role: 'Research & Lit', email: 'chloe.park@university.edu', color: '#B45309', taskIndices: [3, 7] },
      { name: 'Samir Patel', role: 'Editor & Slides', email: 's.patel@university.edu', color: '#9F1239', taskIndices: [8, 9] },
    ],
  };
}
