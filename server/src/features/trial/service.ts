import { z } from 'zod';
import { trialQuestions, type trialInterviewSchema, type TrialReport } from 'shared';
import { generate, line } from '../../utils/ai.js';
import { ApiError } from '../../middleware/errorHandler.js';

async function coach(
  enabled: boolean,
  report: TrialReport,
  task: string,
  input: unknown,
): Promise<TrialReport> {
  if (!enabled) return report;
  const result = await generate(
    task + ' Give up to four concise, specific coaching tips with evidence from the submission.',
    input,
    z.object({ tips: z.array(line).min(1).max(4) }),
  );
  return { ...report, coaching: result.tips };
}

export function reviewResume(resume: string, coaching: boolean) {
  const checks: [RegExp, string, string][] = [
    [
      /\b[\w.+-]+@[\w.-]+\.\w+\b/,
      'Email address',
      'Include a professional email address near your name.',
    ],
    [
      /\b(experience|employment|projects?|work history)\b/i,
      'Experience or project section',
      'Label your experience or projects with a clear heading.',
    ],
    [
      /\b(skills|technologies|competencies|tools)\b/i,
      'Skills section',
      'Group relevant skills under a clear heading.',
    ],
    [
      /\b(education|degree|certifications?|training)\b/i,
      'Education or training',
      'Include relevant education, certifications or training if applicable.',
    ],
    [
      /\b(built|created|shipped|improved|reduced|managed|led|increased|designed|developed|delivered|implemented)\b/i,
      'Action verbs',
      'Start a bullet with a specific action you took.',
    ],
    [
      /\d+(?:\.\d+)?\s*(?:%|users\b|clients\b|customers\b|hours\b|days\b|projects\b)/i,
      'Quantified examples',
      'Where you have evidence, show the scale or result of your work with a number.',
    ],
  ];
  const found: string[] = [],
    suggestions: string[] = [];
  for (const [pattern, label, tip] of checks) {
    if (pattern.test(resume)) found.push(label);
    else suggestions.push(tip);
  }
  return coach(
    coaching,
    {
      summary:
        found.length + ' of ' + checks.length + ' common resume signals found in the PDF text.',
      sections: [
        { title: 'Detected', items: found },
        { title: 'Worth checking', items: suggestions },
      ],
    },
    'Review the resume for clarity, structure and evidence of impact.',
    { resume },
  );
}

const stopWords = new Set(
  'about across also and are all can company for from have has hiring into job looking our role required requirements responsibilities should skills team that the their this with will work working years you your must experience knowledge strong ability who what including using'.split(
    ' ',
  ),
);
function terms(text: string) {
  return text.toLowerCase().match(/[\p{L}][\p{L}\p{N}]*(?:[+#]+|\.[\p{L}\p{N}]+)?/gu) ?? [];
}
export function compareJob(resume: string, jobDescription: string, coaching: boolean) {
  const frequencies = new Map<string, number>();
  for (const term of terms(jobDescription)) {
    if (
      (term.length >= 3 ||
        ['ai', 'ml', 'ui', 'ux', 'go', 'c', 'c#', 'qa', 'hr', 'bi', 'it'].includes(term)) &&
      term.length <= 45 &&
      !stopWords.has(term)
    )
      frequencies.set(term, (frequencies.get(term) ?? 0) + 1);
  }
  const keywords = [...frequencies.keys()]
    .sort((a, b) => frequencies.get(b)! - frequencies.get(a)!)
    .slice(0, 24);
  if (!keywords.length)
    throw new ApiError(400, 'Add specific responsibilities or skills from the posting.');
  const vocabulary = new Set(terms(resume));
  const matched = keywords.filter((term) => vocabulary.has(term));
  const missing = keywords.filter((term) => !vocabulary.has(term));
  return coach(
    coaching,
    {
      summary:
        matched.length +
        ' of ' +
        keywords.length +
        ' terms from the posting appear in your resume. Exact wording can miss synonyms.',
      sections: [
        { title: 'Matching terms', items: matched.length ? [matched.join(', ')] : [] },
        {
          title: 'Other terms in the posting',
          items: missing.length
            ? [missing.join(', '), 'Only add terms that accurately describe your experience.']
            : [],
        },
      ],
    },
    'Compare resume evidence against the job requirements and prioritize meaningful gaps.',
    { resume, jobDescription },
  );
}

export function reviewInterview(
  { role, answers }: z.infer<typeof trialInterviewSchema>,
  coaching: boolean,
) {
  const sections = answers.map((answer, i) => {
    const words = answer.split(/\s+/).length;
    const items = [words + (words === 1 ? ' word' : ' words')];
    if (words < 25) items.push('Give a concrete example and briefly describe the situation.');
    if (!/\bI\b/i.test(answer))
      items.push('Explain your personal contribution in the first person.');
    if (i === 1 && !/\b(because|instead|alternative|chose|trade-off|option|rather)\b/i.test(answer))
      items.push('Compare two options and explain why you chose one.');
    if (
      !/\b(result|outcome|improved|reduced|learned|increased|led to|achieved|saved)\b|\d+%/i.test(
        answer,
      )
    )
      items.push('Close with an observable outcome or a lesson you learned.');
    if (items.length === 1)
      items.push(
        'You included a personal perspective and an outcome indicator. Check that both connect to the role.',
      );
    return { title: 'Answer ' + (i + 1), items };
  });
  return coach(
    coaching,
    {
      summary: 'Practice complete for ' + role + '. Review the structure of each answer.',
      sections,
    },
    'Evaluate the answers for this role. Give a short, actionable tip for each numbered answer.',
    { role, questions: trialQuestions, answers },
  );
}
