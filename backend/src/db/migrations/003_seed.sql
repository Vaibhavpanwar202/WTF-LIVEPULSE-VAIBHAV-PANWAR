-- Repeat-safe first-start seed. PostgreSQL executes this migration on an empty volume.
DO $seed$
DECLARE
  gym_index INTEGER;
  gym_id_value UUID;
  member_id_value UUID;
  i INTEGER;
  member_count INTEGER;
  monthly_count INTEGER;
  quarterly_count INTEGER;
  plan_value TEXT;
  member_type_value TEXT;
  status_value TEXT;
  joined_value TIMESTAMPTZ;
  expiry_value TIMESTAMPTZ;
  last_value TIMESTAMPTZ;
  plan_days INTEGER;
  status_num INTEGER;
  amount_value NUMERIC(10,2);
  first_names TEXT[] := ARRAY['Aarav','Vivaan','Aditya','Vihaan','Arjun','Reyansh','Sai','Ayaan','Krishna','Ishaan','Ananya','Diya','Aadhya','Saanvi','Myra','Aarohi','Priya','Neha','Kavya','Riya','Rahul','Ankit','Rohan','Karan','Vikram','Pooja','Meera','Nisha','Isha','Sneha'];
  last_names TEXT[] := ARRAY['Sharma','Verma','Gupta','Mehta','Patel','Singh','Kumar','Reddy','Nair','Iyer','Malhotra','Kapoor','Joshi','Das','Mishra','Chopra','Bansal','Rao','Shah','Jain'];
  gym_names TEXT[] := ARRAY['WTF Gyms — Lajpat Nagar','WTF Gyms — Connaught Place','WTF Gyms — Bandra West','WTF Gyms — Powai','WTF Gyms — Indiranagar','WTF Gyms — Koramangala','WTF Gyms — Banjara Hills','WTF Gyms — Sector 18 Noida','WTF Gyms — Salt Lake','WTF Gyms — Velachery'];
  cities TEXT[] := ARRAY['New Delhi','New Delhi','Mumbai','Mumbai','Bengaluru','Bengaluru','Hyderabad','Noida','Kolkata','Chennai'];
  capacities INTEGER[] := ARRAY[220,180,300,250,200,180,160,140,120,110];
  member_counts INTEGER[] := ARRAY[650,550,750,600,550,500,450,400,300,250];
  monthly_counts INTEGER[] := ARRAY[325,220,300,240,220,200,225,240,180,150];
  quarterly_counts INTEGER[] := ARRAY[195,220,300,240,220,200,135,100,90,75];
  annual_counts INTEGER[] := ARRAY[130,110,150,120,110,100,90,60,30,25];
  active_perc INTEGER[] := ARRAY[88,85,90,87,89,86,84,82,80,78];
  open_time TIME[] := ARRAY['06:00','06:00','06:00','06:00','05:30','05:30','06:00','06:00','06:00','06:00']::TIME[];
  close_time TIME[] := ARRAY['22:00','22:00','22:00','22:00','22:30','22:30','22:00','21:30','21:00','21:00']::TIME[];
  high_risk_counter INTEGER := 0;
  critical_risk_counter INTEGER := 0;
BEGIN
  RAISE NOTICE 'LIVEPULSE seed: inserting 10 gyms';
  FOR gym_index IN 1..10 LOOP
    INSERT INTO gyms(name,city,address,capacity,status,opens_at,closes_at)
    VALUES(gym_names[gym_index],cities[gym_index],cities[gym_index] || ', India',
      capacities[gym_index],'active',open_time[gym_index],close_time[gym_index])
    ON CONFLICT(name) DO NOTHING;
  END LOOP;

  RAISE NOTICE 'LIVEPULSE seed: inserting exactly 5,000 members and membership payments';
  FOR gym_index IN 1..10 LOOP
    SELECT id INTO gym_id_value FROM gyms WHERE name=gym_names[gym_index];
    member_count := member_counts[gym_index];
    FOR i IN 1..member_count LOOP
      IF i <= monthly_counts[gym_index] THEN plan_value := 'monthly';
      ELSIF i <= monthly_counts[gym_index] + quarterly_counts[gym_index] THEN plan_value := 'quarterly';
      ELSE plan_value := 'annual'; END IF;

      member_type_value := CASE WHEN i % 5 = 0 THEN 'renewal' ELSE 'new' END;
      status_num := (i * 37 + gym_index * 13) % 100;
      status_value := CASE
        WHEN status_num < active_perc[gym_index] THEN 'active'
        WHEN status_num < active_perc[gym_index] + 8 THEN 'inactive'
        ELSE 'frozen' END;

      joined_value := CASE WHEN member_type_value='renewal'
        THEN NOW() - (91 + ((i*7 + gym_index*11) % 90)) * INTERVAL '1 day'
        ELSE NOW() - ((i*13 + gym_index*17) % 90) * INTERVAL '1 day' END;
      plan_days := CASE plan_value WHEN 'monthly' THEN 30 WHEN 'quarterly' THEN 90 ELSE 365 END;
      expiry_value := joined_value + plan_days * INTERVAL '1 day';

      -- Create at least 180 high-risk and 120 critical-risk active candidates before status filtering.
      IF status_value='active' AND i <= 30 THEN
        IF i <= 18 THEN
          last_value := NOW() - (45 + (i % 16)) * INTERVAL '1 day';
          high_risk_counter := high_risk_counter + 1;
        ELSE
          last_value := NOW() - (61 + (i % 20)) * INTERVAL '1 day';
          critical_risk_counter := critical_risk_counter + 1;
        END IF;
      ELSE
        last_value := NOW() - ((i*3 + gym_index) % 40) * INTERVAL '1 day';
      END IF;

      INSERT INTO members(gym_id,name,email,phone,plan_type,member_type,status,joined_at,plan_expires_at,last_checkin_at)
      VALUES(
        gym_id_value,
        first_names[((i*7 + gym_index*3) % array_length(first_names,1))+1] || ' ' ||
          last_names[((i*11 + gym_index) % array_length(last_names,1))+1],
        'member' || gym_index || '_' || i || '@livepulse-demo.in',
        (ARRAY['9','8','7'])[1 + ((i+gym_index)%3)] || LPAD((100000000 + gym_index*100000 + i)::text,9,'0'),
        plan_value,member_type_value,status_value,joined_value,expiry_value,last_value
      ) RETURNING id INTO member_id_value;

      amount_value := CASE plan_value WHEN 'monthly' THEN 1499 WHEN 'quarterly' THEN 3999 ELSE 11999 END;
      INSERT INTO payments(member_id,gym_id,amount,plan_type,payment_type,paid_at,notes)
      VALUES(member_id_value,gym_id_value,amount_value,plan_value,'new',joined_value,'Seeded original membership payment');

      IF member_type_value='renewal' AND joined_value + plan_days * INTERVAL '1 day' < NOW() THEN
        INSERT INTO payments(member_id,gym_id,amount,plan_type,payment_type,paid_at,notes)
        VALUES(member_id_value,gym_id_value,amount_value,plan_value,'renewal',
          joined_value + plan_days * INTERVAL '1 day','Seeded renewal payment');
      END IF;

      -- One actual historical check-in per member, matching last_checkin_at.
      INSERT INTO checkins(member_id,gym_id,checked_in,checked_out)
      VALUES(member_id_value,gym_id_value,last_value,last_value + (45 + (i%46)) * INTERVAL '1 minute');
    END LOOP;
  END LOOP;

  RAISE NOTICE 'LIVEPULSE seed: generating 270,000 historical check-ins';
  FOR gym_index IN 1..10 LOOP
    SELECT id INTO gym_id_value FROM gyms WHERE name=gym_names[gym_index];
    FOR i IN 0..89 LOOP
      INSERT INTO checkins(member_id,gym_id,checked_in,checked_out)
      SELECT m.id,gym_id_value,
        ts.checkin_ts,
        ts.checkin_ts + (45 + (n % 46)) * INTERVAL '1 minute'
      FROM generate_series(1,300) n
      CROSS JOIN LATERAL (
        SELECT ((CURRENT_DATE - i)::timestamp
          + make_interval(hours => CASE
              WHEN n <= 120 THEN 7 + (n % 3)
              WHEN n <= 210 THEN 17 + (n % 4)
              WHEN n <= 255 THEN 10 + (n % 5)
              ELSE 13 + (n % 4)
            END,
            mins => ((n * 17 + i * 11) % 60))) AS checkin_ts
      ) ts
      JOIN LATERAL (
        SELECT id FROM members
        WHERE gym_id=gym_id_value
        ORDER BY id
        OFFSET ((n * 13 + i * 7) % member_counts[gym_index])
        LIMIT 1
      ) m ON TRUE;
    END LOOP;
  END LOOP;

  RAISE NOTICE 'LIVEPULSE seed: synchronizing member last_checkin_at with actual latest visit';
  UPDATE members m SET last_checkin_at = (
    SELECT MAX(c.checked_in) FROM checkins c WHERE c.member_id=m.id
  );

  -- Re-establish the deliberately aged churn segment after historical activity is generated.
  WITH ranked AS (
    SELECT id,gym_id,ROW_NUMBER() OVER (PARTITION BY gym_id ORDER BY id) AS rn
    FROM members WHERE status='active'
  )
  UPDATE checkins c
  SET checked_in = CASE WHEN r.rn <= 18
      THEN NOW() - (45 + (r.rn % 16)) * INTERVAL '1 day'
      ELSE NOW() - (61 + (r.rn % 20)) * INTERVAL '1 day' END,
      checked_out = CASE WHEN r.rn <= 18
      THEN NOW() - (45 + (r.rn % 16)) * INTERVAL '1 day' + INTERVAL '60 minutes'
      ELSE NOW() - (61 + (r.rn % 20)) * INTERVAL '1 day' + INTERVAL '60 minutes' END
  FROM ranked r
  WHERE c.id = (
    SELECT c2.id FROM checkins c2 WHERE c2.member_id=r.id ORDER BY c2.checked_in DESC LIMIT 1
  ) AND r.rn <= 30;

  UPDATE members m SET last_checkin_at=(
    SELECT MAX(c.checked_in) FROM checkins c WHERE c.member_id=m.id
  );

  RAISE NOTICE 'LIVEPULSE seed: constructing anomaly test scenarios';
  -- Bandra West: 280 open sessions, exactly satisfying the 270-300 validation.
  SELECT id INTO gym_id_value FROM gyms WHERE name=gym_names[3];
  INSERT INTO checkins(member_id,gym_id,checked_in,checked_out)
  SELECT m.id,gym_id_value,NOW() - (random()*90) * INTERVAL '1 minute',NULL
  FROM members m WHERE m.gym_id=gym_id_value AND m.status='active'
  ORDER BY m.id LIMIT 280;

  -- Velachery: no open sessions and most recent actual check-in is > 2h10 old.
  SELECT id INTO gym_id_value FROM gyms WHERE name=gym_names[10];
  UPDATE checkins SET checked_out=COALESCE(checked_out,checked_in+INTERVAL '60 minutes')
  WHERE gym_id=gym_id_value AND checked_out IS NULL;
  UPDATE checkins c SET checked_in=NOW()-INTERVAL '3 hours',
      checked_out=NOW()-INTERVAL '2 hours'
  WHERE c.id=(
    SELECT c2.id FROM checkins c2
    WHERE c2.gym_id=gym_id_value ORDER BY c2.checked_in DESC LIMIT 1
  );
  UPDATE members m SET last_checkin_at=(
    SELECT MAX(c.checked_in) FROM checkins c WHERE c.member_id=m.id
  ) WHERE m.gym_id=gym_id_value;

  -- Salt Lake: at least 9 payments totalling >= INR 15,000 on the same weekday last week.
  SELECT id INTO gym_id_value FROM gyms WHERE name=gym_names[9];
  UPDATE payments SET paid_at=CURRENT_DATE-INTERVAL '1 day'
  WHERE gym_id=gym_id_value AND paid_at>=CURRENT_DATE;
  INSERT INTO payments(member_id,gym_id,amount,plan_type,payment_type,paid_at,notes)
  SELECT m.id,gym_id_value,1999,'monthly','renewal',
    (CURRENT_DATE-INTERVAL '7 days') + TIME '10:00'
      + (ROW_NUMBER() OVER (ORDER BY m.id)) * INTERVAL '1 minute',
    'Seeded prior-week revenue-drop scenario'
  FROM members m WHERE m.gym_id=gym_id_value ORDER BY m.id LIMIT 9;

  RAISE NOTICE 'LIVEPULSE seed complete. High-risk active candidates: %, critical-risk active candidates: %',
    high_risk_counter, critical_risk_counter;
END
$seed$;
