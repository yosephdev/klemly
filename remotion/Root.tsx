import React from 'react';
import {Composition} from 'remotion';
import {KlemlyDemo} from './KlemlyDemo';
import {ProductHuntGallery, ProductHuntThumbnail} from './ProductHuntGallery';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="KlemlyDemo"
        component={KlemlyDemo}
        durationInFrames={900}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          brand: 'Klemly',
          url: 'klemly.com',
        }}
      />
      <Composition
        id="PHGallery01Hero"
        component={ProductHuntGallery}
        durationInFrames={1}
        fps={30}
        width={1270}
        height={760}
        defaultProps={{slide: 1}}
      />
      <Composition
        id="PHGallery02Install"
        component={ProductHuntGallery}
        durationInFrames={1}
        fps={30}
        width={1270}
        height={760}
        defaultProps={{slide: 2}}
      />
      <Composition
        id="PHGallery03Train"
        component={ProductHuntGallery}
        durationInFrames={1}
        fps={30}
        width={1270}
        height={760}
        defaultProps={{slide: 3}}
      />
      <Composition
        id="PHGallery04Handoff"
        component={ProductHuntGallery}
        durationInFrames={1}
        fps={30}
        width={1270}
        height={760}
        defaultProps={{slide: 4}}
      />
      <Composition
        id="PHGallery05Pricing"
        component={ProductHuntGallery}
        durationInFrames={1}
        fps={30}
        width={1270}
        height={760}
        defaultProps={{slide: 5}}
      />
      <Composition
        id="PHThumbnail"
        component={ProductHuntThumbnail}
        durationInFrames={1}
        fps={30}
        width={240}
        height={240}
      />
    </>
  );
};
