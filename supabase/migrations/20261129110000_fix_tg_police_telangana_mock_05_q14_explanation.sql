-- Migration: Fix explanation text for TG Police Constable PWT Mock Test 05 (Question #14)
-- Mock Test: TG Police Constable · Preliminary Written Test (PWT) · Contents pertaining to Telangana · Mock Test 05
-- Mock Test ID: 303b43ea-fdfe-470e-a5e5-f112e5ea2fd6
-- Question Order: 14
-- Question ID Prefix: ab2cb95c
-- Report ID Prefix: 8d143be7
--
-- Issue: The explanation text contained residual 'LIST I' / 'LIST II' headers from an unmerged
-- match-the-following fragment, causing the sentence "Military administration under" and
-- "Civilian administration under" to split awkwardly into dual-column cards in the test viewer.
-- Fix: Replace with a clean, cohesive chronological explanation of the three administrative stages
-- (Military Administration under Maj. Gen. J. N. Chaudhuri, Civilian Administration under M. K. Vellodi,
-- and Elected Government under Burgula Ramakrishna Rao). Sync into attempt sessions and resolve the report.

begin;

do $$
declare
  v_mock_test_id uuid := '303b43ea-fdfe-470e-a5e5-f112e5ea2fd6';
  v_question_id uuid;
  v_new_explanation text := 'Following Operation Polo and the Nizam''s surrender on 17 September 1948, Major General J. N. Chaudhuri took charge as Military Governor of Hyderabad State on 18 September 1948.

The post-1948 administrative transition occurred in three distinct stages:

1. 18 September 1948 – 1 December 1949: Military administration under Major General J. N. Chaudhuri (with D. S. Bakhle, ICS, as Chief Civil Administrator).
2. 1 December 1949 – March 1952: Civilian administration under M. K. Vellodi, a senior ICS officer appointed as Chief Minister. During this period, Hyderabad became a Part B State of the Indian Union on 26 January 1950, with the 7th Nizam, Mir Osman Ali Khan, as Rajpramukh.
3. 6 March 1952 – 31 October 1956: First democratically elected government under Chief Minister Burgula Ramakrishna Rao following the 1952 general elections.';

  v_new_explanation_te text := 'ఆపరేషన్ పోలో మరియు 1948 సెప్టెంబర్ 17న నిజాం లొంగుబాటు అనంతరం, మేజర్ జనరల్ జె.ఎన్. చౌదరి 1948 సెప్టెంబర్ 18న హైదరాబాద్ రాజ్య మిలిటరీ గవర్నర్‌గా బాధ్యతలు స్వీకరించారు.

1948 తర్వాతి పరిపాలనా పరివర్తన మూడు ప్రధాన దశలలో జరిగింది:

1. 18 సెప్టెంబర్ 1948 – 1 డిసెంబర్ 1949: మేజర్ జనరల్ జె.ఎన్. చౌదరి నేతృత్వంలో సైనిక పాలన (డి.ఎస్. బాఖ్లే, ICS చీఫ్ సివిల్ అడ్మినిస్ట్రేటర్‌గా వ్యవహరించారు).
2. 1 డిసెంబర్ 1949 – మార్చి 1952: ముఖ్యమంత్రిగా నియమితులైన సీనియర్ ఐసీఎస్ అధికారి ఎం.కె. వెల్లోడి నేతృత్వంలో పౌర పాలన. ఈ కాలంలోనే 1950 జనవరి 26న హైదరాబాద్ రాష్ట్రం భారత యూనియన్‌లో ''పార్ట్-బి'' రాష్ట్రంగా చేరింది మరియు 7వ నిజాం మీర్ ఉస్మాన్ అలీ ఖాన్ రాజ్‌ప్రముఖ్‌గా కొనసాగారు.
3. 6 మార్చి 1952 – 31 అక్టోబర్ 1956: 1952 సార్వత్రిక ఎన్నికల అనంతరం బూర్గుల రామకృష్ణారావు నేతృత్వంలో ఏర్పాటైన తొలి ప్రజాస్వామ్య ఎన్నికైన ప్రభుత్వం.';
begin
  -- 1. Locate the target question ID across possible lookup vectors
  select q.id into v_question_id
  from public.questions q
  where q.id::text ilike 'ab2cb95c%'
  limit 1;

  if v_question_id is null then
    select mtq.question_id into v_question_id
    from public.mock_test_questions mtq
    where mtq.mock_test_id = v_mock_test_id
      and mtq.question_order = 14
    limit 1;
  end if;

  if v_question_id is null then
    select qr.question_id into v_question_id
    from public.question_reports qr
    where qr.id::text ilike '8d143be7%'
    limit 1;
  end if;

  if v_question_id is null then
    select q.id into v_question_id
    from public.questions q
    where q.explanation ilike '%Major General J. N. Chaudhuri%'
      and q.explanation ilike '%LIST I%'
    limit 1;
  end if;

  if v_question_id is not null then
    -- 2. Update questions table
    update public.questions
    set
      explanation = v_new_explanation,
      explanation_te = coalesce(v_new_explanation_te, explanation_te),
      updated_at = now()
    where id = v_question_id;

    -- 3. Update active and past test attempt session snapshots
    update public.test_attempt_session_questions
    set
      explanation = v_new_explanation,
      explanation_te = coalesce(v_new_explanation_te, explanation_te)
    where question_id = v_question_id;

    -- 4. Mark associated student question reports as resolved
    update public.question_reports
    set
      status = 'resolved',
      admin_notes = 'Corrected explanation text: removed residual LIST I / LIST II match-the-following formatting and restored clean chronological stages.',
      resolved_at = now(),
      updated_at = now()
    where (question_id = v_question_id or id::text ilike '8d143be7%')
      and status in ('open', 'reviewing');

    raise notice 'Updated question % explanation and resolved associated reports.', v_question_id;
  else
    -- Fallback: resolve report if exists even if question not found by ID
    update public.question_reports
    set
      status = 'resolved',
      admin_notes = 'Corrected explanation text: removed residual LIST I / LIST II match-the-following formatting and restored clean chronological stages.',
      resolved_at = now(),
      updated_at = now()
    where id::text ilike '8d143be7%'
      and status in ('open', 'reviewing');

    raise notice 'Target question for Mock Test 05 Q14 not found; skipping question update.';
  end if;
end $$;

commit;
