// All the cards, words and questions.
(function (root) {
const lines = s => s.trim().split('\n').map(x => x.trim()).filter(Boolean);
const pairs = s => lines(s).map(x => x.split('|').map(y => y.trim()));

// name | cheat sheet for the friend who is answering
const celebs = pairs(`
Michael Jackson|King of Pop, moonwalk, Thriller
Beyoncé|Singer, Destiny's Child, Single Ladies
Rihanna|Singer from Barbados, Umbrella, Fenty
Eminem|Rapper from Detroit, Lose Yourself
Taylor Swift|Singer-songwriter, the Eras Tour
Drake|Rapper from Toronto, Hotline Bling
Kanye West|Rapper, Gold Digger, Yeezy
Lady Gaga|Singer, Poker Face, wore a meat dress
Justin Bieber|Canadian singer, Baby
Billie Eilish|Singer, Bad Guy
Ed Sheeran|English singer with red hair, Shape of You
Adele|English singer, Hello, Rolling in the Deep
Freddie Mercury|Lead singer of Queen
Elvis Presley|King of Rock and Roll
Bob Marley|Jamaican reggae legend
Shakira|Colombian singer, Hips Don't Lie
Snoop Dogg|Rapper from California, Drop It Like It's Hot
Jay-Z|Rapper from Brooklyn, married to Beyoncé
Madonna|Queen of Pop, Like a Prayer
John Lennon|One of the Beatles, Imagine
The Weeknd|Canadian singer, Blinding Lights
Britney Spears|Singer, Toxic, ...Baby One More Time
50 Cent|Rapper from New York, In Da Club
Tupac Shakur|Rapper, California Love, died in 1996
Cristiano Ronaldo|Portuguese footballer, CR7
Lionel Messi|Argentine footballer, won the 2022 World Cup
Neymar|Brazilian footballer
Kylian Mbappé|French footballer, very fast striker
David Beckham|English footballer, famous free kicks
Zinedine Zidane|French footballer, 2006 final headbutt
Michael Jordan|Chicago Bulls basketball legend
LeBron James|NBA star nicknamed King James
Kobe Bryant|LA Lakers basketball legend
Stephen Curry|NBA star, three-point shooter
Shaquille O'Neal|Giant NBA center turned TV personality
Serena Williams|American tennis champion
Roger Federer|Swiss tennis legend
Usain Bolt|Jamaican sprinter, fastest man ever
Muhammad Ali|Boxer, float like a butterfly
Mike Tyson|Heavyweight boxer who bit an ear
Khabib Nurmagomedov|UFC champion who retired undefeated, 29-0
Conor McGregor|Irish UFC fighter
Lewis Hamilton|British Formula 1 champion
Tiger Woods|American golf legend
Michael Phelps|Swimmer with the most Olympic golds
Leonardo DiCaprio|Actor, Titanic, Inception
Brad Pitt|Actor, Fight Club, Troy
Johnny Depp|Actor, Captain Jack Sparrow
Tom Cruise|Actor, Mission: Impossible, Top Gun
Will Smith|Actor, Men in Black, the Oscars slap
Dwayne Johnson|The Rock, wrestler turned actor
Jackie Chan|Martial arts star, Rush Hour
Bruce Lee|Martial arts legend, Enter the Dragon
Keanu Reeves|Actor, The Matrix, John Wick
Robert Downey Jr.|Actor, Iron Man
Angelina Jolie|Actress, Tomb Raider, Maleficent
Scarlett Johansson|Actress, Black Widow
Morgan Freeman|Actor with a famous voice
Samuel L. Jackson|Actor, Pulp Fiction, Nick Fury
Jim Carrey|Comedy actor, The Mask, The Truman Show
Arnold Schwarzenegger|Bodybuilder, The Terminator, ex-governor
Sylvester Stallone|Actor, Rocky, Rambo
Jason Statham|Bald English action star, The Transporter
Ryan Reynolds|Actor, Deadpool
Emma Watson|Actress, Hermione in Harry Potter
Zendaya|Actress, Euphoria, Spider-Man, Dune
Timothée Chalamet|Actor, Dune, Wonka
Margot Robbie|Actress, Barbie, Harley Quinn
Marilyn Monroe|Blonde Hollywood icon of the 1950s
Charlie Chaplin|Silent film star with a bowler hat
Mr. Bean|Clumsy comedy character with a teddy bear
Adam Sandler|Comedy actor, Grown Ups, Happy Gilmore
Kevin Hart|Short comedian, Ride Along
Vin Diesel|Actor, Fast & Furious, "family"
Elon Musk|Tesla and SpaceX boss
Steve Jobs|Apple co-founder, black turtleneck
Bill Gates|Microsoft co-founder
Mark Zuckerberg|Facebook founder
Jeff Bezos|Amazon founder
MrBeast|YouTuber with giant giveaways
PewDiePie|Swedish gaming YouTuber
Kim Kardashian|Reality TV star, SKIMS
Kylie Jenner|Reality TV star, makeup brand
Gordon Ramsay|Shouting British chef
Oprah Winfrey|American talk show queen
Joe Rogan|Podcast host and UFC commentator
Khaby Lame|TikTok star who reacts without speaking
Albert Einstein|Physicist, E = mc², wild hair
Isaac Newton|English scientist, gravity and the apple
Nikola Tesla|Inventor, alternating current
Marie Curie|Scientist, radioactivity, two Nobel Prizes
Leonardo da Vinci|Painted the Mona Lisa
Vincent van Gogh|Dutch painter, The Starry Night, cut his ear
Pablo Picasso|Spanish painter, cubism
Wolfgang Amadeus Mozart|Austrian composer, child prodigy
William Shakespeare|English writer, Romeo and Juliet
Napoleon Bonaparte|French emperor, lost at Waterloo
Cleopatra|Queen of ancient Egypt
Julius Caesar|Roman leader, betrayed by Brutus
Genghis Khan|Founder of the Mongol Empire
Queen Elizabeth II|British queen for 70 years
Princess Diana|Princess of Wales, mother of William and Harry
Barack Obama|44th US president
Donald Trump|US president, The Apprentice
Nelson Mandela|South African president, 27 years in prison
Mahatma Gandhi|Indian independence leader
Neil Armstrong|First person on the Moon
Harry Potter|Wizard with a lightning scar
Batman|Bruce Wayne, Gotham City
Spider-Man|Peter Parker, shoots webs
SpongeBob SquarePants|Lives in a pineapple under the sea
Shrek|Green ogre with a donkey friend
Darth Vader|Star Wars villain, Luke's father
Homer Simpson|Yellow cartoon dad who loves donuts
Pikachu|Yellow electric Pokémon
Super Mario|Italian plumber from Nintendo
Sherlock Holmes|Detective at 221B Baker Street
James Bond|British spy, 007
Santa Claus|Red suit, reindeer, presents
The Joker|Batman's clown enemy
Walter White|Chemistry teacher from Breaking Bad
Naruto|Ninja with an orange outfit
Winnie the Pooh|Bear who loves honey
`);

// word | words you can't say
const taboo = pairs(`
Pizza|Italy, cheese, slice, dough
Birthday|cake, age, party, born
Titanic|ship, iceberg, sink, Leonardo
Football|ball, goal, team, kick
Selfie|photo, phone, camera, yourself
Netflix|series, movie, watch, chill
Astronaut|space, moon, rocket, NASA
Hangover|drink, alcohol, morning, headache
Vampire|blood, bite, Dracula, night
Tinder|swipe, date, match, app
Sushi|Japan, rice, fish, raw
Snowman|winter, carrot, cold, build
Honeymoon|wedding, trip, couple, married
Traffic jam|cars, road, stuck, wait
Dentist|teeth, doctor, mouth, drill
Elevator|up, floor, building, button
Lion|king, animal, jungle, roar
Barcelona|Spain, Messi, city, football
Homework|school, teacher, study, student
Tattoo|ink, skin, needle, permanent
Karaoke|sing, song, microphone, bar
Mosquito|bite, insect, blood, itch
Passport|travel, country, airport, border
Gym|workout, muscle, weights, fitness
Ice cream|cold, cone, vanilla, summer
Wi-Fi|internet, password, router, connect
Halloween|costume, pumpkin, October, candy
Umbrella|rain, wet, open, Rihanna
Coffee|drink, morning, caffeine, Starbucks
Zombie|dead, brain, walk, apocalypse
Robot|machine, metal, computer, human
Taxi|driver, car, Uber, yellow
Beard|face, hair, shave, chin
Pirate|ship, treasure, eye patch, parrot
Diet|food, eat, weight, lose
Instagram|photo, follow, story, app
Haircut|barber, scissors, short, salon
Egypt|pyramid, desert, Cairo, pharaoh
Parachute|jump, plane, fall, sky
Lottery|win, money, ticket, numbers
Snoring|sleep, loud, night, nose
Magician|trick, rabbit, hat, wand
Popcorn|movie, corn, cinema, butter
Google|search, internet, website, find
Penguin|bird, Antarctica, ice, black
Alarm clock|wake, morning, ring, time
Burger|meat, bun, McDonald's, fries
Kangaroo|Australia, jump, pouch, animal
Shower|water, wash, bathroom, wet
Chess|king, queen, board, checkmate
Bodyguard|protect, celebrity, strong, security
Sunburn|skin, red, beach, hot
YouTube|video, watch, channel, subscribe
Dragon|fire, fly, wings, monster
Bride|wedding, dress, white, groom
Bank robber|money, steal, mask, gun
Banana|yellow, fruit, monkey, peel
Volcano|lava, mountain, erupt, hot
Blind date|meet, friend, restaurant, romantic
Bitcoin|crypto, money, digital, currency
Eiffel Tower|Paris, France, tall, iron
Spider|web, legs, insect, scared
Harry Potter|wizard, magic, Hogwarts, Ron
Tourist|travel, camera, visit, country
Pillow|sleep, head, bed, soft
Grandmother|old, mother, family, cook
Speeding ticket|police, fast, car, fine
Mirror|look, glass, reflection, yourself
Ghost|dead, scary, white, haunted
Marathon|run, long, race, kilometers
Chocolate|sweet, brown, candy, cocoa
Superman|hero, fly, Clark, cape
Doctor|hospital, sick, medicine, nurse
Las Vegas|casino, gamble, Nevada, hangover
Toothbrush|teeth, paste, clean, mouth
Cowboy|horse, hat, Texas, West
Christmas|Santa, tree, December, gift
Password|secret, login, account, type
Shark|ocean, teeth, fish, attack
Emoji|face, text, smile, phone
Waiter|restaurant, food, order, tip
Laundry|clothes, wash, dirty, machine
Cristiano Ronaldo|football, Portugal, CR7, Messi
Time travel|future, past, machine, back
Jail|prison, crime, police, locked
Ketchup|tomato, red, sauce, fries
Sauna|hot, sweat, steam, Finland
Breakup|relationship, ex, sad, boyfriend
Black Friday|shopping, sale, discount, November
Pregnant|baby, woman, months, belly
Boxing|punch, gloves, ring, fight
Jet lag|flight, sleep, tired, time zone
Sunglasses|eyes, sun, wear, dark
Cactus|desert, plant, spikes, green
Nightmare|dream, sleep, scary, bad
Bodybuilder|muscle, gym, Arnold, strong
Fast food|McDonald's, burger, quick, eat
Wedding ring|finger, gold, marry, diamond
Skydiving|jump, plane, parachute, sky
Job interview|work, hire, questions, boss
`).map(([w, f]) => [w, f.split(', ')]);

// strange word | what it really means
const bluff = pairs(`
Gongoozler|Someone who idly watches boats on a canal
Borborygmus|The rumbling sound your stomach makes
Snollygoster|A clever person with no principles
Tittle|The little dot on top of the letter i
Philtrum|The groove between your nose and upper lip
Griffonage|Handwriting so bad nobody can read it
Agelast|A person who never laughs
Dysania|Finding it extremely hard to get out of bed
Defenestrate|To throw someone or something out of a window
Quomodocunquize|To make money in any way you possibly can
Ultracrepidarian|Someone who gives opinions on things they know nothing about
Nudiustertian|Relating to the day before yesterday
Abibliophobia|The fear of running out of things to read
Lethologica|Being unable to remember the right word
Aglet|The plastic tip on the end of a shoelace
Petrichor|The pleasant smell of rain on dry ground
Crapulous|Feeling ill from too much food or drink
Zarf|A holder that protects your hand from a hot cup
Punt|The hollow in the bottom of a wine bottle
Tmesis|Splitting a word in two by putting another word in the middle
Callipygian|Having a beautifully shaped backside
Cockalorum|A small man with a very high opinion of himself
Bumfuzzle|To confuse someone
Widdershins|In the opposite direction to the clock
Lollygag|To waste time doing nothing useful
Jentacular|Relating to breakfast
Pandiculation|Stretching and yawning when you are tired
Sialoquent|Spraying saliva while talking
Xertz|To gulp something down quickly and greedily
Ludic|Playful in an aimless, spontaneous way
Mumpsimus|A person who refuses to stop making the same mistake
Fard|To put on makeup
Collywobbles|Stomach pain or butterflies from nerves
Absquatulate|To leave suddenly
Cachinnate|To laugh very loudly
Erinaceous|Resembling a hedgehog
Smellfungus|A person who finds fault with everything
Kakorrhaphiophobia|The fear of failure
Pogonotrophy|The growing and grooming of a beard
Pauciloquent|Using very few words when speaking
Interrobang|A question mark and exclamation mark in one symbol
Rasher|A single slice of bacon
Glabella|The smooth area between your eyebrows
Misophonia|A strong dislike of sounds like chewing
Oxter|An armpit
Bibble|To drink often, or to eat noisily
Cromulent|Acceptable, a word made up by The Simpsons
Gynotikolobomassophile|Someone who likes nibbling on a woman's earlobe
Hallux|The big toe
Rhinotillexis|The act of picking your nose
Mamihlapinatapai|A look between two people who each hope the other will make the first move
Nibling|The child of your brother or sister
`);

const words = `about actor album alien angel angry apple beach beard blade blame blast blend block blood board brain brave bread break brick bride bring brown brush burst cabin cable candy chain chair charm chase cheap chess chest chief clean clock cloud coach coast couch cover crash cream crime crown dance dream dress drink drive eagle earth empty enemy event extra faith false fault fever field fight flame flash float floor flute focus force fresh front frost fruit funny ghost giant glass globe glove grape grass green group guest guide happy heart heavy honey horse hotel house human image jelly joker judge juice knife knock laser laugh layer lemon light lucky lunch magic maple march match medal metal money month motor mouse mouth movie music nerve night noise north novel nurse ocean olive onion orbit paint panda paper party peace peach pearl phone photo piano pilot pizza plane plant plate point power press price pride prize proud queen quick quiet radio raise reach rider river robot rocky royal salad sauce scale scary score shade shake shape share shark sharp shelf shirt shock short skate skill sleep smart smile smoke snack snake solar solid south space speed spice split sport stage stamp steam steel stone storm story sugar sunny sweet sword table tiger toast tooth torch total touch tower track trade train treat trick truck trust truth uncle video virus visit voice waste watch water whale wheel white woman world wrist young youth zebra`.split(/\s+/).filter(w => w.length === 5);

const cats = lines(`
A celebrity
Something in the kitchen
An animal
A country
A city
A food
A movie
A TV series
A brand
A job
An excuse for being late
Something you'd find in a bathroom
A sport
A musician or band
A first name
Something you should never say on a first date
A reason to break up
A thing you can't live without
Something you'd bring to a desert island
A fictional character
Something that smells bad
A drink
Something you'd find in a car
A hobby
A body part
Something expensive
A villain
Something you do every morning
A footballer or athlete
Something people lie about
A school subject
Something that makes noise
An item of clothing
Something you'd hide from your parents
A fruit or vegetable
Something round
A bad gift
Something at a wedding
An app or website
Something you'd see at the beach
A car brand or model
Something people are scared of
A superhero
Something you'd find in space
A terrible name for a dog
Something cold
A dessert
Something in this room
A reason to call the police
A word people shout
Something you can break
A video game
Something you'd buy with a million dollars
A famous historical person
Something you do on your phone
A pizza topping
A song title
Something sticky
Something you'd find in a hospital
Something that annoys everyone
`);

// this | or that
const know = pairs(`
Get $1 million today|Get $5,000 every month for life
Be able to fly|Be able to read minds
Lose your phone for a month|Lose your best friend's trust for a day
Always be 10 minutes late|Always be 40 minutes early
Fight one horse-sized duck|Fight 100 duck-sized horses
Be famous and broke|Be rich and unknown
Never eat pizza again|Never eat burgers again
Live by the sea|Live in the mountains
Know when you'll die|Know how you'll die
Travel to the past|Travel to the future
Sing in front of 1,000 people|Dance in front of 1,000 people
Give up music|Give up movies and series
Be the funniest person in the room|Be the smartest person in the room
Read your ex's messages|Never know what they said
Date someone who's always late|Date someone who's always on their phone
Have your search history go public|Have your camera roll go public
Survive a zombie apocalypse|Die in the first week
Tell a painful truth|Tell a kind lie
Cook dinner|Do the dishes
Sleep with socks on|Sleep without socks
Text back in 5 seconds|Text back in 5 business days
Call|Text
Cats|Dogs
Early morning|Late night
Beach holiday|City trip
Plan every detail|Figure it out when we get there
Window seat|Aisle seat
Sweet|Salty
Go to space for a week|Go to any party in history
Win an Oscar|Win an Olympic gold medal
Be the boss|Have zero responsibility
Go back to school for a year|Work a boring job for a year
Have no internet for a week|Have no hot water for a week
Get a tattoo your friend picks|Get a haircut your friend picks
Horror movie|Comedy movie
Cry at a movie|Never cry at movies
Split the bill|Take turns paying
Buy it now|Wait for the sale
Be stuck in a lift with your ex|Be stuck in a lift with your boss
Marry for love|Marry for money
Leave the party first|Leave the party last
Eat the last slice|Offer the last slice
Forgive quickly|Hold the grudge
Apologize first|Wait for the other person
Be too hot|Be too cold
Speak every language|Play every instrument
Restart life with what you know now|Jump 10 years ahead with $5 million
Be invisible|Be super strong
Lose at a game quietly|Demand a rematch
Admit you're lost|Keep walking confidently
Eat only breakfast food forever|Eat only dinner food forever
Have a personal chef|Have a personal driver
Be on a reality show|Be on a quiz show
Send the risky text|Delete the risky text
Trust your gut|Make a list of pros and cons
Get roasted|Do the roasting
Skip small talk|Actually enjoy small talk
Sit in the front row|Sit at the very back
Finish a bad movie|Switch it off
Have a big wedding|Have a tiny wedding
Pay to skip the line|Wait in line and complain
Never get angry again|Never get tired again
`);

const wave = pairs(`
Overrated|Underrated
Terrible superpower|Amazing superpower
Boring celebrity|Fascinating celebrity
Bad first date|Perfect first date
Cheap|Expensive
Normal thing to say|Weird thing to say
Useless in a zombie apocalypse|Essential in a zombie apocalypse
Ugly name|Beautiful name
Easy to spell|Hard to spell
Forgivable|Unforgivable
Smells awful|Smells amazing
Not a sport|Definitely a sport
Boring job|Dream job
Harmless|Deadly
Good person|Bad person
Not embarrassing|Extremely embarrassing
Snack|Full meal
Fades fast|Lasts forever
Talentless|Super talented
Unattractive quality|Attractive quality
Quiet place|Loud place
Easy to break|Unbreakable
Bad present|Great present
Only kids like it|Only adults like it
Movie you forget|Movie you remember forever
Terrible pet|Wonderful pet
Waste of money|Worth every cent
Low effort|High effort
Would lose a fight to you|Would destroy you in a fight
Cold|Hot
Not a sandwich|Definitely a sandwich
Uncool|Cool
Safe to eat|Risky to eat
Bad habit|Good habit
Nobody knows them|Everybody knows them
Calm animal|Angry animal
Should be illegal|Should be free for everyone
Worst city to live in|Best city to live in
Tiny problem|Huge problem
Sad song|Happy song
Bad advice|Great advice
Easy to do drunk|Impossible to do drunk
Invented recently|Around forever
Trashy|Classy
Hard to find|Everywhere
Bad roommate|Perfect roommate
Red flag|Green flag
Round|Pointy
`);

const emoji = pairs(`
🚢🧊💔|Titanic
🦁👑|The Lion King
🕷️👨|Spider-Man
🧙‍♂️💍🌋|The Lord of the Rings
👦⚡🏰|Harry Potter
🐠🔍|Finding Nemo
🦖🏝️🚙|Jurassic Park
🤡🎈|It
❄️👭⛄|Frozen
🧸🤠🚀|Toy Story
🦇🌃|Batman
👻🚫🔫|Ghostbusters
🏴‍☠️🚢🌊|Pirates of the Caribbean
👩‍🦰🧜‍♀️🐠|The Little Mermaid
🐀👨‍🍳🇫🇷|Ratatouille
🏎️💨👨‍👩‍👧‍👦|Fast & Furious
🥊🇺🇸🏃|Rocky
🦍🏙️✈️|King Kong
🎈🏠👴|Up
🚗⚡⏰|Back to the Future
🐼🥋|Kung Fu Panda
🧪👨‍🏫💊|Breaking Bad
👑🐉⚔️|Game of Thrones
🦑🎮🟥|Squid Game
🏦🎭🔴|Money Heist
💊🔴🔵🕶️|The Matrix
🌹👸🐻|Beauty and the Beast
🪔🧞‍♂️🐒|Aladdin
👽🚲🌕|E.T.
🦈🏊‍♀️🏖️|Jaws
🍫🏭🎩|Charlie and the Chocolate Factory
💤🌀🏙️|Inception
🃏😂🌃|Joker
👩‍🎤👠💗|Barbie
💣☢️🎩|Oppenheimer
🔨⚡👱‍♂️|Thor
🐧🧊💃|Happy Feet
🤖❤️🌱|WALL-E
🏝️🏐🧔|Cast Away
🐝🎬💛|Bee Movie
🧛‍♂️🍎💕|Twilight
🏹🔥👧|The Hunger Games
🐶✏️🔫|John Wick
👨‍👩‍👧‍👦🏠🎄😱|Home Alone
🍌🟡👓|Minions
🧟🚶‍♂️🧠|The Walking Dead
🚲👧🔦👾|Stranger Things
🐺💵📈|The Wolf of Wall Street
👗👠😈|The Devil Wears Prada
🍺🐯👶|The Hangover
👨‍🚀🌽🕳️|Interstellar
🟢👹🫏|Shrek
🏃‍♂️🍫🪶|Forrest Gump
🎹🌃💃🕺|La La Land
`);

root.CONTENT = { celebs, taboo, bluff, words, cats, know, wave, emoji };
})(typeof window !== 'undefined' ? window : globalThis);
