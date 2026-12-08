function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatUnpaddedMockTestLabel(seriesNumber?: number | null): string {
  if (typeof seriesNumber === "number" && Number.isFinite(seriesNumber)) {
    return `Mock Test ${Math.max(1, Math.trunc(seriesNumber))}`;
  }
  return "Mock Test 1";
}

function resolveNotificationLabels({
  examName,
  subjectName,
  seriesNumber,
  testScope,
  testTitle,
}: {
  examName: string;
  subjectName?: string | null;
  seriesNumber?: number | null;
  testScope?: string | null;
  testTitle?: string;
}) {
  const trimmedExam = examName.trim();
  const trimmedSubject = subjectName?.trim() || null;
  const hasSeriesNumber = typeof seriesNumber === "number" && Number.isFinite(seriesNumber);
  const mockTestLabel = hasSeriesNumber
    ? formatUnpaddedMockTestLabel(seriesNumber)
    : (() => {
        const match = testTitle?.match(/\bMock\s*Test\s*0*(\d+)\b/i);
        return match ? `Mock Test ${Math.max(1, Number(match[1]))}` : (testTitle?.trim() || "Mock Test 1");
      })();

  const scopeLabel = trimmedSubject
    ? trimmedSubject
    : testScope === "paper" || !trimmedSubject
      ? "Full Length"
      : null;

  return {
    trimmedExam,
    trimmedSubject,
    scopeLabel,
    mockTestLabel,
  };
}

export function formatMockTestNotificationSubject({
  examName,
  subjectName,
  seriesNumber,
  testScope,
  testTitle = "",
}: {
  examName: string;
  subjectName?: string | null;
  seriesNumber?: number | null;
  testScope?: string | null;
  testTitle?: string;
  siteName?: string;
}): string {
  const { trimmedExam, trimmedSubject, mockTestLabel } = resolveNotificationLabels({
    examName,
    subjectName,
    seriesNumber,
    testScope,
    testTitle,
  });

  if (trimmedSubject) {
    return `New Mock Test: ${trimmedExam} - ${trimmedSubject} - ${mockTestLabel}`;
  }

  if (typeof seriesNumber === "number" && Number.isFinite(seriesNumber)) {
    const scopePrefix = testScope === "paper" ? "Full Length " : "";
    return `New Mock Test: ${trimmedExam} - ${scopePrefix}${mockTestLabel}`;
  }

  const trimmedTitle = testTitle.trim();
  const titleIncludesExam = trimmedTitle.toLowerCase().startsWith(trimmedExam.toLowerCase());
  const mainPart = trimmedTitle
    ? titleIncludesExam
      ? trimmedTitle
      : `${trimmedExam} - ${trimmedTitle}`
    : `${trimmedExam} - ${mockTestLabel}`;
  return `New Mock Test: ${mainPart}`;
}

export function buildMockTestNotificationEmail({
  studentName,
  examName,
  subjectName,
  seriesNumber,
  testScope,
  testTitle = "",
  testUrl,
  durationMinutes,
  questionCount,
  siteName = "Varadhi Prep",
}: {
  studentName: string;
  examName: string;
  subjectName?: string | null;
  seriesNumber?: number | null;
  testScope?: string | null;
  testTitle?: string;
  testUrl: string;
  durationMinutes: number;
  questionCount: number;
  siteName?: string;
}) {
  const safeName = studentName.trim() || "Student";
  const { trimmedExam, trimmedSubject, scopeLabel, mockTestLabel } = resolveNotificationLabels({
    examName,
    subjectName,
    seriesNumber,
    testScope,
    testTitle,
  });

  const subject = formatMockTestNotificationSubject({
    examName: trimmedExam,
    subjectName: trimmedSubject,
    seriesNumber,
    testScope,
    testTitle,
    siteName,
  });

  const displaySubjectOrType = trimmedSubject ?? scopeLabel ?? "Full Length";
  const subjectRowLabel = trimmedSubject ? "Subject" : "Format";

  const textContent = `Hi ${safeName},

We have just published a new mock test for ${trimmedExam} on ${siteName}.

Exam: ${trimmedExam}
${subjectRowLabel}: ${displaySubjectOrType}
Test: ${mockTestLabel}
Duration: ${durationMinutes} mins
Questions: ${questionCount}

Start the test here:
${testUrl}

You can take this test anytime and check your score, accuracy, and question-wise explanations right after submitting.

Best regards,
Team ${siteName}
https://varadhiprep.in`;

  const htmlSafeName = escapeHtml(safeName);
  const htmlExamName = escapeHtml(trimmedExam);
  const htmlSubjectOrType = escapeHtml(displaySubjectOrType);
  const htmlMockTestLabel = escapeHtml(mockTestLabel);
  const htmlSiteName = escapeHtml(siteName);
  const htmlSubject = escapeHtml(subject);
  const htmlTestUrl = escapeHtml(testUrl);

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>${htmlSubject}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">

          <!-- Simple Header -->
          <tr>
            <td style="background-color:#eef2ff;padding:20px 28px;border-bottom:1px solid #e0e7ff;text-align:left;">
              <p style="margin:0;font-size:13px;font-weight:700;color:#4f46e5;">
                ${htmlSiteName}
              </p>
              <h1 style="margin:4px 0 0;font-size:19px;font-weight:700;color:#0f172a;line-height:1.3;">
                New Mock Test Published
              </h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#1e293b;">
                Hi ${htmlSafeName},
              </p>

              <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155;">
                We have just published a new mock test for <strong>${htmlExamName}</strong>:
              </p>

              <!-- Details Table -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;border-collapse:separate;margin:0 0 24px;">
                <tr>
                  <td style="padding:10px 16px;font-size:13px;color:#64748b;width:110px;border-bottom:1px solid #e2e8f0;">
                    Exam
                  </td>
                  <td style="padding:10px 16px;font-size:14px;color:#0f172a;font-weight:600;border-bottom:1px solid #e2e8f0;">
                    ${htmlExamName}
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 16px;font-size:13px;color:#64748b;width:110px;border-bottom:1px solid #e2e8f0;">
                    ${subjectRowLabel}
                  </td>
                  <td style="padding:10px 16px;font-size:14px;color:#0f172a;font-weight:600;border-bottom:1px solid #e2e8f0;">
                    ${htmlSubjectOrType}
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 16px;font-size:13px;color:#64748b;width:110px;border-bottom:1px solid #e2e8f0;">
                    Test
                  </td>
                  <td style="padding:10px 16px;font-size:14px;color:#4f46e5;font-weight:600;border-bottom:1px solid #e2e8f0;">
                    ${htmlMockTestLabel}
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 16px;font-size:13px;color:#64748b;width:110px;border-bottom:1px solid #e2e8f0;">
                    Duration
                  </td>
                  <td style="padding:10px 16px;font-size:14px;color:#334155;border-bottom:1px solid #e2e8f0;">
                    ${durationMinutes} mins
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 16px;font-size:13px;color:#64748b;width:110px;">
                    Questions
                  </td>
                  <td style="padding:10px 16px;font-size:14px;color:#334155;">
                    ${questionCount}
                  </td>
                </tr>
              </table>

              <!-- CTA Button -->
              <div style="margin:0 0 24px;">
                <a href="${htmlTestUrl}" style="display:inline-block;background-color:#4f46e5;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:12px 24px;border-radius:6px;">
                  Start Mock Test
                </a>
              </div>

              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                You can take this test anytime and check your score, accuracy, and question-wise explanations right after submitting.
              </p>

              <p style="margin:0;font-size:14px;line-height:1.6;color:#334155;">
                Best regards,<br>
                Team ${htmlSiteName}
              </p>
            </td>
          </tr>

          <!-- Simple Footer -->
          <tr>
            <td style="background-color:#f8fafc;padding:16px 28px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;line-height:1.5;">
              You received this email because you previously practiced ${htmlExamName} tests on
              <a href="https://varadhiprep.in" style="color:#4f46e5;text-decoration:none;">${htmlSiteName}</a>.
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  return { subject, textContent, htmlContent };
}
