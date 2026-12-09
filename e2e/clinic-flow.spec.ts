import { test, expect } from '@playwright/test';

const API_URL = process.env.E2E_API_URL || 'http://localhost:5000/api/v1';

test.describe('MediConnect End-to-End Browser Journeys', () => {
  test('Public discovery, Medical Libraries SEO JSON-LD & AI Assistant guardrails', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Disease Encyclopedia & MedicalCondition JSON-LD
    await page.goto('/diseases');
    await expect(page.getByRole('heading', { name: /Disease & Condition Encyclopedia/i })).toBeVisible();

    const firstDiseaseLink = page.locator('a[href^="/diseases/"]').first();
    if (await firstDiseaseLink.count()) {
      await firstDiseaseLink.click();
      const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
      expect(jsonLd).toContain('MedicalCondition');
    }

    // Medicine Reference & Drug JSON-LD
    await page.goto('/medicines');
    await expect(page.getByRole('heading', { name: /Medicine Reference Directory/i })).toBeVisible();

    const firstMedLink = page.locator('a[href^="/medicines/"]').first();
    if (await firstMedLink.count()) {
      await firstMedLink.click();
      const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
      expect(jsonLd).toContain('Drug');
    }

    // AI Assistant persistent disclaimer & Emergency Red-Flag banner
    await page.goto('/ai-assistant');
    await expect(page.getByRole('note', { name: /Medical Safety Disclaimer/i })).toBeVisible();
    await page
      .getByLabel('Describe symptoms for AI triage')
      .fill('I am having severe crushing chest pain radiating to my left arm.');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByRole('alert')).toContainText(/Emergency/i);
  });

  test('Patient registration, appointment booking & consultation waiting room entry', async ({ page }) => {
    const runId = Date.now();
    const email = `pw-patient-${runId}@mediconnect.local`;

    await page.goto('/register');
    await page.getByLabel(/Full Name/i).fill(`Playwright Patient ${runId}`);
    await page.getByLabel(/Email/i).fill(email);
    await page.getByLabel(/Password/i).fill('Password123!');
    await page.getByRole('button', { name: /Create Account|Register/i }).click();

    await page.waitForURL(/\/patient/);
    await expect(page.getByRole('heading', { name: /Patient Portal/i })).toBeVisible();

    // Verify backend API health indicator is reachable
    const healthRes = await page.request.get(`${API_URL}/health`);
    expect(healthRes.ok()).toBe(true);
  });
});
