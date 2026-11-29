-- Fix AP EO Indian History Mock Test 02 Question on Ashtadiggajas
-- Issue: List-I had mixed numbering ('1.', '2.', '3.', 'D.') and mismatched with options A, B, C, D.
-- Canonical Match:
-- A. Allasani Peddana -> ii. Manucharitramu (Svarochisha Manu Sambhavamu)
-- B. Nandi Timmana (Mukku Timmana) -> i. Parijatapaharanamu
-- C. Tenali Ramakrishna -> iv. Panduranga Mahatmyamu
-- D. Dhurjati -> iii. Srikalahasteeswara Mahatmyamu & Satakamu
-- Correct Option: A-ii, B-i, C-iv, D-iii (Option C)

DO $$
DECLARE
    v_question_id UUID;
    v_target_q_text TEXT;
    v_target_q_text_te TEXT;
    v_opt_a TEXT;
    v_opt_b TEXT;
    v_opt_c TEXT;
    v_opt_d TEXT;
    v_opt_a_te TEXT;
    v_opt_b_te TEXT;
    v_opt_c_te TEXT;
    v_opt_d_te TEXT;
    v_explanation TEXT;
    v_explanation_te TEXT;
BEGIN
    v_target_q_text := 'Match the prominent court poets of Sri Krishnadevaraya''s literary circle (the celebrated Ashtadiggajas) in List-I with their landmark masterworks in List-II:

List-I (Ashtadiggaja Poet):
A. Allasani Peddana
B. Nandi Timmana (Mukku Timmana)
C. Tenali Ramakrishna
D. Dhurjati

List-II (Kavya / Masterpiece):
i. Parijatapaharanamu
ii. Manucharitramu (Svarochisha Manu Sambhavamu)
iii. Srikalahasteeswara Mahatmyamu & Satakamu
iv. Panduranga Mahatmyamu';

    v_target_q_text_te := 'జాబితా-Iలోని శ్రీకృష్ణదేవరాయల భువనవిజయం ఆస్థానాన్ని అలంకరించిన ''అష్టదిగ్గజ'' కవులను జాబితా-IIలోని వారి ప్రసిద్ధ ప్రబంధ కావ్యాలతో సరిగ్గా జతపరచండి:

జాబితా-I (అష్టదిగ్గజ కవి):
A. అల్లసాని పెద్దన
B. నంది తిమ్మన (ముక్కు తిమ్మన)
C. తెనాలి రామకృష్ణుడు
D. ధూర్జటి

జాబితా-II (ప్రసిద్ధ ప్రబంధ కావ్యం):
i. పారిజాతాపహరణము
ii. మనుచరిత్రము (స్వారోచిష మను సంభవము)
iii. శ్రీకాళహస్తీశ్వర మాహాత్మ్యము & శతకము
iv. పాండురంగ మాహాత్మ్యము';

    v_opt_a := 'A-i, B-ii, C-iv, D-iii';
    v_opt_b := 'A-ii, B-iv, C-i, D-iii';
    v_opt_c := 'A-ii, B-i, C-iv, D-iii';
    v_opt_d := 'A-iv, B-i, C-ii, D-iii';

    v_opt_a_te := 'A-i, B-ii, C-iv, D-iii';
    v_opt_b_te := 'A-ii, B-iv, C-i, D-iii';
    v_opt_c_te := 'A-ii, B-i, C-iv, D-iii';
    v_opt_d_te := 'A-iv, B-i, C-ii, D-iii';

    v_explanation := 'Correct Answer: C (A-ii, B-i, C-iv, D-iii)

Detailed Match Analysis:
• A. Allasani Peddana -> ii. Manucharitramu (Svarochisha Manu Sambhavamu): Revered as "Andhra Kavita Pitamaha", his magnum opus inaugurated the Prabandha era in Telugu literature.
• B. Nandi Timmana (Mukku Timmana) -> i. Parijatapaharanamu: Celebrated for "Mukku Timmana mudu paluku" (delicate, lyrical sweetness), composed to reconcile Krishnadevaraya and queen Tirumala Devi.
• C. Tenali Ramakrishna -> iv. Panduranga Mahatmyamu: Renowned scholar-poet who composed this high-register devotional Prabandha, counted among the Pancha Mahakavyas of Telugu.
• D. Dhurjati -> iii. Srikalahasteeswara Mahatmyamu & Srikalahasteeswara Satakamu: An ardent Shaivite poet praised by Krishnadevaraya for his sweet poetic grace ("Sthutamati yaina Andhrudu Dhurjati").';

    v_explanation_te := 'సరైన సమాధానం: C (A-ii, B-i, C-iv, D-iii)

వివరణ:
• A. అల్లసాని పెద్దన -> ii. మనుచరిత్రము (స్వారోచిష మను సంభవము): ''ఆంధ్ర కవితా పితామహుడు''గా బిరుదాంకితుడైన పెద్దన రచించిన మనుచరిత్ర ప్రబంధ యుగానికి నాంది పలికింది.
• B. నంది తిమ్మన (ముక్కు తిమ్మన) -> i. పారిజాతాపహరణము: ''ముక్కు తిమ్మన ముద్దు పలుకు''గా ప్రసిద్ధి చెందిన మృదువైన కవిత్వంతో శ్రీకృష్ణదేవరాయలు మరియు తిరుమలాదేవిల మధ్య సయోధ్య కోసం ఈ కావ్యాన్ని రచించారు.
• C. తెనాలి రామకృష్ణుడు -> iv. పాండురంగ మాహాత్మ్యము: అద్భుతమైన ప్రౌఢ కవిత్వంతో పాండురంగ మాహాత్మ్యాన్ని రచించారు, ఇది తెలుగు పంచ మహాకావ్యాలలో ఒకటిగా పరిగణించబడుతుంది.
• D. ధూర్జటి -> iii. శ్రీకాళహస్తీశ్వర మాహాత్మ్యము & శతకము: పరమ శివభక్తుడైన ధూర్జటిని రాయలు "స్తుతమతియైన యాంధ్రకవి ధూర్జటి పల్కులకేల కల్గెనో యతులిత మాధురీ మహిమ" అని ప్రశంసించారు.';

    -- Identify question by import_key or subject + matching text
    SELECT q.id INTO v_question_id
    FROM public.questions q
    WHERE q.import_key = 'appsc-eo-hist-m02-015'
       OR (q.question_text ILIKE '%Allasani Peddana%' AND q.question_text ILIKE '%Parijatapaharanamu%')
    LIMIT 1;

    -- If not found by direct key, search mock test questions for mock test 2
    IF v_question_id IS NULL THEN
        SELECT mtq.question_id INTO v_question_id
        FROM public.mock_test_questions mtq
        JOIN public.questions q ON q.id = mtq.question_id
        WHERE mtq.mock_test_id = 'd95f6b19-f0b0-41d3-a364-50f40d57af1b'
          AND (q.question_text ILIKE '%Allasani Peddana%' OR mtq.question_order IN (7, 15))
        ORDER BY CASE WHEN q.question_text ILIKE '%Allasani Peddana%' THEN 1 ELSE 2 END
        LIMIT 1;
    END IF;

    IF v_question_id IS NOT NULL THEN
        -- 1. Update questions table
        UPDATE public.questions
        SET question_text = v_target_q_text,
            question_text_te = v_target_q_text_te,
            option_a = v_opt_a,
            option_b = v_opt_b,
            option_c = v_opt_c,
            option_d = v_opt_d,
            option_a_te = v_opt_a_te,
            option_b_te = v_opt_b_te,
            option_c_te = v_opt_c_te,
            option_d_te = v_opt_d_te,
            correct_answer = 'C',
            explanation = v_explanation,
            explanation_te = v_explanation_te,
            updated_at = NOW()
        WHERE id = v_question_id;

        -- 2. Update active/cached attempt session questions
        UPDATE public.test_attempt_session_questions
        SET question_text = v_target_q_text,
            question_text_te = v_target_q_text_te,
            option_a = v_opt_a,
            option_b = v_opt_b,
            option_c = v_opt_c,
            option_d = v_opt_d,
            option_a_te = v_opt_a_te,
            option_b_te = v_opt_b_te,
            option_c_te = v_opt_c_te,
            option_d_te = v_opt_d_te,
            correct_answer = 'C',
            explanation = v_explanation,
            explanation_te = v_explanation_te
        WHERE question_id = v_question_id;

        -- 3. Resolve any reports filed for this question
        UPDATE public.question_reports
        SET status = 'resolved',
            admin_notes = COALESCE(admin_notes, '') || ' Fixed Ashtadiggajas poet/work numbering and options format.',
            updated_at = NOW()
        WHERE question_id = v_question_id;

        RAISE NOTICE 'Successfully updated Ashtadiggajas question % in mock test 02', v_question_id;
    ELSE
        RAISE NOTICE 'Question not found via standard selectors; trying broader match.';
        
        -- Broader fallback: match any question containing 'Ashtadiggaja'
        FOR v_question_id IN
            SELECT id FROM public.questions
            WHERE question_text ILIKE '%Ashtadiggaja%'
              AND (question_text ILIKE '%Peddana%' OR question_text ILIKE '%Dhurjati%')
        LOOP
            UPDATE public.questions
            SET question_text = v_target_q_text,
                question_text_te = v_target_q_text_te,
                option_a = v_opt_a,
                option_b = v_opt_b,
                option_c = v_opt_c,
                option_d = v_opt_d,
                option_a_te = v_opt_a_te,
                option_b_te = v_opt_b_te,
                option_c_te = v_opt_c_te,
                option_d_te = v_opt_d_te,
                correct_answer = 'C',
                explanation = v_explanation,
                explanation_te = v_explanation_te,
                updated_at = NOW()
            WHERE id = v_question_id;

            UPDATE public.test_attempt_session_questions
            SET question_text = v_target_q_text,
                question_text_te = v_target_q_text_te,
                option_a = v_opt_a,
                option_b = v_opt_b,
                option_c = v_opt_c,
                option_d = v_opt_d,
                option_a_te = v_opt_a_te,
                option_b_te = v_opt_b_te,
                option_c_te = v_opt_c_te,
                option_d_te = v_opt_d_te,
                correct_answer = 'C',
                explanation = v_explanation,
                explanation_te = v_explanation_te
            WHERE question_id = v_question_id;

            RAISE NOTICE 'Updated question % via fallback match', v_question_id;
        END LOOP;
    END IF;
END $$;
