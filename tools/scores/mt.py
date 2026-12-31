import json,music21 as m
D='/home/user/musetrainer/library/scores/'
# original solo piano works by composers whose work is public domain; arrangements by unknown or living arrangers are left out
P=[('12_Variations_of_Twinkle_Twinkle_Little_Star','12 Variations on Twinkle, Twinkle','Mozart'),('Arabesque_L._66_No._1_in_E_Major','Arabesque No. 1','Debussy'),('Bach_Minuet_in_G_Major_BWV_Anh._114','Minuet in G, BWV Anh. 114','Petzold'),('Chopin_-_Nocturne_Op._9_No._1','Nocturne in B-flat minor, Op. 9 No. 1','Chopin'),('Chopin_-_Nocturne_Op_9_No_2_E_Flat_Major','Nocturne in E-flat, Op. 9 No. 2','Chopin'),('Clair_de_Lune__Debussy','Clair de Lune','Debussy'),('Fur_Elise','Für Elise','Beethoven'),('Gnossienne_No._1','Gnossienne No. 1','Satie'),('Gymnopdie_No._1__Satie','Gymnopédie No. 1','Satie'),('La_Campanella_-_Grandes_Etudes_de_Paganini_No._3_-_Franz_Liszt','La Campanella','Liszt'),('Liebestraum_No._3_in_A_Major','Liebestraum No. 3','Liszt'),('Maple_Leaf_Rag_Scott_Joplin','Maple Leaf Rag','Joplin'),('Nocturne_No._20_in_C_Minor','Nocturne No. 20 in C-sharp minor','Chopin'),('Piano_Sonata_No._11_K._331_3rd_Movement_Rondo_alla_Turca','Rondo alla Turca','Mozart'),('Prelude_I_in_C_major_BWV_846_-_Well_Tempered_Clavier_First_Book','Prelude in C, BWV 846','Bach'),('Prelude_No._2_BWV_847_in_C_Minor','Prelude in C minor, BWV 847','Bach'),('Prlude_Opus_28_No._4_in_E_Minor__Chopin','Prelude in E minor, Op. 28 No. 4','Chopin'),('Sonata_No._16_1st_Movement_K._545','Sonata in C, K. 545, 1st movement','Mozart'),('Sonate_No._14_Moonlight_1st_Movement','Moonlight Sonata, 1st movement','Beethoven'),('Sonate_No._14_Moonlight_3rd_Movement','Moonlight Sonata, 3rd movement','Beethoven'),('Sonate_No._8_Pathetique_2nd_Movement','Pathétique Sonata, 2nd movement','Beethoven'),('The_Entertainer_-_Scott_Joplin_-_1902','The Entertainer','Joplin'),('Waltz_Opus_64_No._2_in_C_Minor','Waltz in C-sharp minor, Op. 64 No. 2','Chopin'),('Waltz_in_A_MinorChopin','Waltz in A minor','Chopin')]
out=[]
for f,t,by in P:
    try:
        s=m.converter.parse(D+f+'.mxl').stripTies();b=s.metronomeMarkBoundaries();ns=[]
        sec=lambda o:sum((min(e,o)-a)*60/(mm.getQuarterBPM() or 100) for a,e,mm in b if a<o)
        for i,p in enumerate(s.parts):
            for n in p.recurse().notes:
                if n.duration.isGrace or 'Harmony' in n.classes:continue
                o=float(n.getOffsetInHierarchy(s));q=float(n.quarterLength)
                for x in n.pitches:ns.append((sec(o),sec(o+q)-sec(o),x.midi,0 if i==len(s.parts)-1 or i>=2 else 1,80))
        out.append(dict(title=t,by=by,notes=ns));print(t,len(ns),round(ns[-1][0]))
    except Exception as e:print(t,'ERR',repr(e)[:100])
json.dump(out,open('/home/user/scores/mt.json','w'))
