"""Scene 2: 'dimaag kharab... 3-4 din se nahaya nahi... today I was just walking... 3 din ho gaye'.
C2 serif keyword -> T04 day tiles insert (band wipe) -> T03 in-scene label -> T13 ghost numeral + pill."""
import sys, os
sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
from plan_lib import *
from project_helpers import pre_A

MAIN, ACCENTS = 'T04', ['C2', 'T03', 'T13']
sc = SceneCtx(__file__)
t_dim, t_hai, t_34 = sc.t('dimaag'), sc.t('hai', 2.5), sc.t('3-4')
t_nah, t_I, t_today, t_walk = sc.t('nahaya'), sc.t('just', 4.0), sc.t('today'), sc.t('walking')
t_theek, t_3 = sc.t('theek hai'), sc.t('3', 8.0)
ins_t0, ins_t1 = t_hai - 0.05, t_I - 0.02
tiles = [(t_34 + 0.14 * i, 'calendar', 'Din %d%s' % (i + 1, '?' if i == 3 else ''), P['mute'] if i == 3 else P['accent']) for i in range(4)]


def insert_days(cv, t, ctx):
    tpl.icon_tiles(cv, t, tiles, cols=2, tile=300, gap=40, cy=760, group_at=t_nah - 0.1)
    tpl.strike_icon(cv, t, t_nah, 'drop', W / 2, 1330, 200, P['accent'])


def face(cv, t, ctx):
    tpl.serif_keyword(cv, t, t_dim, ins_t0, 'dimaag kharab.', lead='literally bataun,', cy=1330, size=175)
    tpl.scene_label(cv, t, t_today - 0.05, t_walk + 0.9, 'Today,', 'just walking...', x=600, y=400)
    tpl.ghost_numeral(cv, t, t_theek, 99, '3', cy=1230, size=620, alpha=0.26)
    tpl.label_pill(cv, t, t_3 + 0.05, 99, 'din bina nahaye', cy=1380, icon_name='drop')


scene = sc.make(cams=[(0, 1.0, None), (t_dim, 1.12, None), (ins_t0, 1.0, None), (t_I, 1.06, None), (t_walk - 0.3, 1.14, None), (t_theek, 1.0, None)],
                face=face, pre=pre_A, top_trim=18, hide_caps=[(t_dim, ins_t0)],
                inserts=[dict(t0=ins_t0, t1=ins_t1, draw=insert_days, bg=P['canvas_gray'], trans_in='band', caps='dark', cap_y=1560)],
                sfx=[(ins_t0, tpl.sfx('whoosh', -24)), (t_34, tpl.ticks(4, 0.14, -32)), (t_3 + 0.05, tpl.sfx('pop', -30))])

if __name__ == '__main__':
    sc.main(scene)
