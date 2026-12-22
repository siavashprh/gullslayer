import cv2,numpy as np,sys
im=[cv2.imread(f's_{x}.jpg') for x in sys.argv[1:]]
if len(im)%2: im.append(im[0]*0)
cv2.imwrite('sheet.jpg',np.vstack([np.hstack(im[i:i+2]) for i in range(0,len(im),2)]))
