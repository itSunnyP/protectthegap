# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Thai first jobbers, roughly 22–28, in their first salaried job. They open a shared link on their phone, alone, in a spare moment. The job: find out, in a few minutes and without being sold anything, whether they could pay if they got sick or hurt tomorrow.

## Product Purpose

GapCart (formerly ProtectTheGap; the repo keeps its old name so links and QR codes still work) teaches the "protection gap": the part of a big medical or income-loss bill that social security and company welfare do not cover. Success is the visitor leaving knowing roughly how big their own gap is and which kind of cover would shrink it. Education only.

## Positioning

It teaches through a shopping-app metaphor the audience already lives in: monthly spending is a cart, risks arrive as lump-sum bills, social security and company welfare are free discount codes that only cover part, and insurance is a paid code whose premium comes out of the same monthly budget. The trade-off between wants and protection is felt, not explained.

## Operating Context

Self-serve via a shared link, mobile first, no account. One run takes a few minutes: enter salary and welfare, fill a cart, check out, see the gap. A second format (a chat on the day something happens) is being explored and may later sit beside the cart game.

## Capabilities and Constraints

- Plain HTML/CSS/JS, no framework, no backend, no login, hosted on GitHub Pages.
- Thai only.
- All numbers live in `data.js`, each with a source and data year shown in the "ที่มาของตัวเลข" popup (checked Nov 2026). Values without a source (accident cost, example company limit, the 3-month income scenario) are labelled as team estimates in the app.
- Generic insurance types only: premiums are market ranges from several published brochures; no insurer brand or plan is named in the app (full references live in the slide appendix).
- No call to action to buy, no share image, no win condition.

## Brand Commitments

- Own name "GapCart" (not "GapShop": avoid reading as a Gap clothing store) and its own mint-green identity; must not look like Shopee or any real marketplace (no Shopee name, logo or orange).
- Wording: risks are "ค่าความเสี่ยง"; paid insurance codes read "ซื้อโค้ด" / "ซื้อแล้ว".

## Evidence on Hand

Sourced figures: inpatient cost (MOPH 2024 report, table 32), hospitalisation and road-injury rates (NSO 2023, ThaiRSC 2024), social security and labour-law rights (2026). No testimonials or partners. Do not invent any.

## Product Principles

1. Feel the trade-off before naming it.
2. Never sell; never shame the visitor for their choices.
3. Speak like a friend in everyday Thai, not like an insurer.
4. Every number shown must be traceable to `data.js` or the visitor's own input.
