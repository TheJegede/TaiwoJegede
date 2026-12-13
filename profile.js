// @ts-check
// Read the same published examples and employment history that visitors can open without JS.
export async function readProfile() {
    const response = await fetch('about.html');
    if (!response.ok) throw new Error('Written portfolio unavailable');
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    const content = template.content;
    const projects = [...content.querySelectorAll('[data-project]')].map(article => ({
        key: article.getAttribute('data-project') ?? '',
        title: text(article, 'h3'),
        summary: text(article, '.summary'),
        result: text(article, '.result'),
        site: new URL(article.querySelector('a.product')?.getAttribute('href') ?? '').href,
        caseStudy: `about.html#${article.id}`,
        sample: [...article.querySelectorAll('.demo li')].map(item => ({
            title: text(item, 'strong'),
            body: (item.textContent ?? '').slice(text(item, 'strong').length).trim(),
        })),
    }));
    const roles = [...content.querySelectorAll('[data-role]')].map(article => ({
        id: article.id,
        title: text(article, 'h3'),
        company: text(article, '.company'),
        dates: text(article, '.dates'),
        notes: [...article.querySelectorAll('ul li')].map(item => item.textContent),
    }));
    if (!projects.length || !roles.length) throw new Error('Missing portfolio sections');
    return { projects, roles };
}

/** @param {Element} root @param {string} selector */
function text(root, selector) {
    const value = root.querySelector(selector)?.textContent?.trim();
    if (!value) throw new Error(`Missing ${selector}`);
    return value;
}
