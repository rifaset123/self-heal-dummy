import { test, expect } from '@playwright/test';

test.describe('Conduit login', () => {
  test('should login successfully', async ({ page }) => {
    // Navigate to the application
    await page.goto('https://conduit.bondaracademy.com/');
    
    // Click Sign In button
    await page.getByRole('link', { name: 'Sign in' }).click();
    
    // Verify we're on the login page
    await expect(page).toHaveURL(/.*\/login/);
    
    // Fill in login credentials and submit
    await page.getByRole('textbox', { name: 'Email' }).fill('pwtest@test.com');
    await page.getByRole('textbox', { name: 'Password' }).fill('Welcome2');
    await page.getByRole('button', { name: 'Sign in' }).click();
    
    // Verify successful login
    await expect(page).toHaveURL('https://conduit.bondaracademy.com/');
    await expect(page.getByRole('link', { name: 'pwtest' })).toBeVisible();
  });
});