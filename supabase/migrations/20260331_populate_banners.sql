-- Populate banners table with sample data
-- 10 active banners for each placement with the user's link

DO $$
DECLARE
    target_link TEXT := 'https://www.google.com/url?sa=t&source=web&rct=j&url=https%3A%2F%2Fwww.vecteezy.com%2Fvector-art%2F35065292-black-friday-sale-promo-banner-with-abstract-balloon-red-and-black-ratio-2-1-landscape-template-vector-eps10&ved=0CBYQjRxqFwoTCJjigPfLypMDFQAAAAAdAAAAABAI&opi=89978449';
    home_imgs TEXT[] := ARRAY[
        'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=1200',
        'https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=1200',
        'https://images.unsplash.com/photo-1517048676732-d65bc937f952?w=1200',
        'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=1200',
        'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=1200',
        'https://images.unsplash.com/photo-1552664730-d307ca884978?w=1200',
        'https://images.unsplash.com/photo-1454165833767-02202a996222?w=1200',
        'https://images.unsplash.com/photo-1553877522-43269d4ea984?w=1200',
        'https://images.unsplash.com/photo-1551434678-e076c223a692?w=1200',
        'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=1200'
    ];
    comp_imgs TEXT[] := ARRAY[
        'https://images.unsplash.com/photo-1586281380349-631531a34d4f?w=1200',
        'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=1200',
        'https://images.unsplash.com/photo-1579389083046-e3df9c2b3325?w=1200',
        'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=1200',
        'https://images.unsplash.com/photo-1543269865-cbf427effbad?w=1200',
        'https://images.unsplash.com/photo-1543269664-76bc3997d9ea?w=1200',
        'https://images.unsplash.com/photo-1542744094-24638eff58bb?w=1200',
        'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=1200',
        'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=1200',
        'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?w=1200'
    ];
    app_imgs TEXT[] := ARRAY[
        'https://images.unsplash.com/photo-1581092795360-fd1ca04f0952?w=1200',
        'https://images.unsplash.com/photo-1581090700227-1e37b190418e?w=1200',
        'https://images.unsplash.com/photo-1581091226033-d5c48150dbaa?w=1200',
        'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1200',
        'https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=1200',
        'https://images.unsplash.com/photo-1556761175-b413da4baf72?w=1200',
        'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=1200',
        'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=1200',
        'https://images.unsplash.com/photo-1573164713988-8665fc963095?w=1200',
        'https://images.unsplash.com/photo-1573165231977-3f0e27763756?w=1200'
    ];
BEGIN
    -- Home Banners (10)
    FOR i IN 1..10 LOOP
        INSERT INTO public.banners (image_url, link_url, position, active, sort_order)
        VALUES (home_imgs[i], target_link, 'home', true, i);
    END LOOP;

    -- Companies Banners (10)
    FOR i IN 1..10 LOOP
        INSERT INTO public.banners (image_url, link_url, position, active, sort_order)
        VALUES (comp_imgs[i], target_link, 'companies', true, i);
    END LOOP;

    -- Applicants Banners (10)
    FOR i IN 1..10 LOOP
        INSERT INTO public.banners (image_url, link_url, position, active, sort_order)
        VALUES (app_imgs[i], target_link, 'applicants', true, i);
    END LOOP;
END $$;
