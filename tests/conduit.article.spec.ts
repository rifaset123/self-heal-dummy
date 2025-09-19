import { test, expect } from '@playwright/test';
import Healer from '../utils/healer'

const URL = 'https://conduit.bondaracademy.com/';
const TEST_USER = {
  email: 'pwtest@test.com',
  password: 'Welcome2',
  username: 'pwtest'
};


test.describe('Article Management', () => {
  test.setTimeout(12000); // Increase timeout for slow networks

  test('should create and delete an article', async ({ page }) => {
    // Step 1: Navigate to home and login
    await page.goto(URL);
    await page.getByRole('link', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(`${URL}login`);

    // Fill login form
    await page.getByRole('textbox', { name: 'Email' }).fill(TEST_USER.email);
    await page.getByRole('textbox', { name: 'Password' }).fill(TEST_USER.password);
    await page.getByRole('button', { name: 'Log in' }).click();

    // Verify successful login
    await expect(page.locator('nav')).toContainText(TEST_USER.username);

    // Step 2: Navigate to new article page
    await page.getByRole('link', { name: 'New Article' }).click();
    await expect(page).toHaveURL(`${URL}editor`);

    // Step 3: Create article with random content
    const timestamp = Date.now();
    const articleTitle = `Test Article - ${timestamp}`;
    const articleDescription = 'This is an automated test article';
    const articleBody = '# Main Content\n\nThis is the main content of our test article.\n\n## Features\n- Automated testing\n- Playwright integration\n- Easy verification\n\nCreated by automated test script.';

    // Wait for editor form to be ready
    await page.waitForSelector('form');
    
    // Fill article fields
    await page.getByRole('textbox', { name: 'Article Title' }).fill(articleTitle);
    await page.getByRole('textbox', { name: "What's this article about?" }).fill(articleDescription);
    await page.getByRole('textbox', { name: /Write your article/i }).fill(articleBody);
    await page.getByRole('textbox', { name: 'Enter tags' }).fill('test, automation');

    // Publish article
    await page.getByRole('button', { name: 'Publish Article' }).click();

    // Step 4: Verify article details
    await page.waitForSelector('.article-page');
    await expect(page.getByRole('heading', { name: articleTitle })).toBeVisible();
    
    const articleActions = page.locator('.article-meta').last();
    await expect(articleActions.getByRole('link', { name: /Edit Article/i })).toBeVisible();
    await expect(articleActions.getByRole('button', { name: /Delete Article/i })).toBeVisible();

    // Verify article content
    const articleContent = page.locator('.article-content');
    await expect(articleContent).toContainText('Main Content');
    await expect(articleContent).toContainText('Features');
    await expect(articleContent).toContainText('Created by automated test script');

    // Step 5: Delete article
    await articleActions.getByRole('button', { name: 'Delete Article' }).click();
    
    // Verify redirect to home page
    await expect(page).toHaveURL(URL);
  });
});
