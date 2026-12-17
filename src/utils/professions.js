// Comprehensive healthcare professions list and predictive keyword/symptom matching

export const HEALTHCARE_PROFESSIONS = [
  'General Practitioner',
  'Nurse',
  'Midwife',
  'Pharmacist',
  'Physiotherapist',
  'Dentist',
  'Optometrist',
  'Medical Lab Scientist',
  'Radiographer',
  'Nutritionist / Dietitian',
  'Occupational Therapist',
  'Speech Therapist',
  'Psychologist / Therapist',
  'Community Health Officer (CHEW)',
  'Paramedic / EMT',
  'Caregiver / Home Health Aide',
  'Pediatrician',
  'Cardiologist',
  'Dermatologist',
  'Orthopedic Specialist',
  'Gynecologist / Obstetrician',
  'Psychiatrist',
  'Ophthalmologist',
  'ENT Specialist',
  'Neurologist',
  'Endocrinologist',
  'General Surgeon',
]

const PROFESSION_SYNONYMS = [
  {
    profession: 'General Practitioner',
    keywords: ['gp', 'doctor', 'physician', 'fever', 'malaria', 'flu', 'cough', 'cold', 'checkup', 'headache', 'family medicine', 'general medicine'],
  },
  {
    profession: 'Nurse',
    keywords: ['nursing', 'rn', 'wound', 'dressing', 'injection', 'iv', 'drip', 'vitals', 'blood pressure', 'catheter', 'post-op'],
  },
  {
    profession: 'Midwife',
    keywords: ['birth', 'maternity', 'pregnancy', 'antenatal', 'postnatal', 'delivery', 'labor', 'breastfeeding', 'newborn'],
  },
  {
    profession: 'Pharmacist',
    keywords: ['pharmacy', 'medication', 'drug', 'prescription', 'medicine', 'dosage', 'refill'],
  },
  {
    profession: 'Physiotherapist',
    keywords: ['physio', 'rehab', 'rehabilitation', 'back pain', 'neck pain', 'joint', 'stroke', 'mobility', 'massage', 'sports injury', 'arthritis'],
  },
  {
    profession: 'Dentist',
    keywords: ['dental', 'tooth', 'teeth', 'toothache', 'gum', 'cleaning', 'extraction'],
  },
  {
    profession: 'Optometrist',
    keywords: ['eye', 'vision', 'glasses', 'blurry', 'sight', 'optometry'],
  },
  {
    profession: 'Medical Lab Scientist',
    keywords: ['lab', 'laboratory', 'blood test', 'test', 'sample', 'urinalysis', 'cbc', 'genotype', 'malaria test', 'diagnostics'],
  },
  {
    profession: 'Radiographer',
    keywords: ['xray', 'x-ray', 'scan', 'ultrasound', 'imaging', 'mri', 'ct'],
  },
  {
    profession: 'Nutritionist / Dietitian',
    keywords: ['diet', 'nutrition', 'weight', 'meal plan', 'diabetes diet', 'obesity', 'malnutrition'],
  },
  {
    profession: 'Occupational Therapist',
    keywords: ['occupational', 'daily living', 'motor skills', 'hand therapy', 'sensory'],
  },
  {
    profession: 'Speech Therapist',
    keywords: ['speech', 'stutter', 'swallowing', 'language', 'aphasia', 'voice'],
  },
  {
    profession: 'Psychologist / Therapist',
    keywords: ['mental', 'therapy', 'counseling', 'anxiety', 'depression', 'stress', 'trauma', 'psychotherapy'],
  },
  {
    profession: 'Community Health Officer (CHEW)',
    keywords: ['chew', 'community health', 'immunization', 'primary care', 'vaccine', 'outreach'],
  },
  {
    profession: 'Paramedic / EMT',
    keywords: ['paramedic', 'emt', 'emergency', 'ambulance', 'first aid', 'trauma', 'urgent'],
  },
  {
    profession: 'Caregiver / Home Health Aide',
    keywords: ['caregiver', 'home health', 'elderly', 'aged', 'senior care', 'companionship', 'bedridden', 'bathing'],
  },
  {
    profession: 'Pediatrician',
    keywords: ['child', 'baby', 'infant', 'pediatric', 'kid', 'toddler', 'vaccination'],
  },
  {
    profession: 'Cardiologist',
    keywords: ['heart', 'cardiac', 'chest pain', 'hypertension', 'bp', 'palpitations'],
  },
  {
    profession: 'Dermatologist',
    keywords: ['skin', 'rash', 'eczema', 'acne', 'itch', 'dermatology'],
  },
  {
    profession: 'Orthopedic Specialist',
    keywords: ['bone', 'fracture', 'knee', 'spine', 'orthopedic', 'sprain'],
  },
  {
    profession: 'Gynecologist / Obstetrician',
    keywords: ['obgyn', 'gynecology', 'women', 'pelvic', 'pregnancy', 'maternity', 'fertility'],
  },
]

export function getProfessionSuggestions(query = '') {
  const q = query.trim().toLowerCase()
  if (!q) return []

  const scored = new Map()

  for (const prof of HEALTHCARE_PROFESSIONS) {
    const lower = prof.toLowerCase()
    if (lower.startsWith(q)) {
      scored.set(prof, 3)
    } else if (lower.includes(q)) {
      scored.set(prof, 2)
    }
  }

  for (const entry of PROFESSION_SYNONYMS) {
    if (entry.keywords.some((kw) => kw.includes(q) || q.includes(kw))) {
      if (!scored.has(entry.profession)) {
        scored.set(entry.profession, 1)
      }
    }
  }

  return [...scored.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([profession]) => profession)
    .slice(0, 6)
}

export function matchesProfessionQuery(professional, query = '') {
  const q = query.trim().toLowerCase()
  if (!q) return true

  const haystack = [
    professional?.name,
    professional?.profession,
    professional?.specialization,
    professional?.bio,
    ...(professional?.services || []).map((s) => s?.name),
    ...(professional?.serviceAreas || professional?.service_areas || []).map((a) => a?.name),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

  if (haystack.includes(q)) return true

  const matchedProfessions = getProfessionSuggestions(q)
  if (matchedProfessions.length === 0) return false

  return matchedProfessions.some((suggested) => {
    const sLower = suggested.toLowerCase()
    return (
      haystack.includes(sLower) ||
      sLower
        .split(/[\s/()]+/)
        .filter((part) => part.length > 3)
        .some((part) => haystack.includes(part))
    )
  })
}

export function formatProfessionalName(professional) {
  const rawName = (professional?.name || '').trim()
  if (!rawName) return 'Clinician'
  return rawName
}
